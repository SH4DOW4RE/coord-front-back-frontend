import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MarketplaceApi } from './marketplace-api.service';
import { PRODUCTS, USER, CART } from '../shared/fixtures';
import { contractConstraints, contractOperations } from './schema.generated';

const base='http://localhost:9999';
const credentials={username:'bob_123',password:'abcdAB123!@'};
describe('MarketplaceApi (HttpClient testing backend)',()=>{
  let api:MarketplaceApi; let http:HttpTestingController;
  beforeEach(()=>{TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});api=TestBed.inject(MarketplaceApi);http=TestBed.inject(HttpTestingController);});
  afterEach(()=>http.verify());
  it('uses contract development server and normalizes changed URL',()=>{
    expect(api.baseUrl).toBe(contractConstraints.developmentUrl);
    api.setBaseUrl('https://example.com///'); expect(api.baseUrl).toBe('https://example.com');
  });
  const operations = [
    {method:'GET',path:'/health',contract:'/health',call:(a:MarketplaceApi)=>a.health(),response:{status:'ok'},body:null,auth:false},
    {method:'GET',path:'/products',contract:'/products',call:(a:MarketplaceApi)=>a.listProducts(),response:PRODUCTS,body:null},
    {method:'GET',path:'/products/search?q=T%20%26%20shirt',contract:'/products/search',call:(a:MarketplaceApi)=>a.searchProducts('T & shirt'),response:PRODUCTS,body:null},
    {method:'GET',path:`/products/${PRODUCTS[0].uuid}`,contract:'/products/{id}',call:(a:MarketplaceApi)=>a.getProduct(PRODUCTS[0].uuid),response:PRODUCTS[0],body:null},
    {method:'POST',path:'/user/login',contract:'/user/login',call:(a:MarketplaceApi)=>a.login(credentials),response:USER,body:credentials},
    {method:'POST',path:'/user/register',contract:'/user/register',call:(a:MarketplaceApi)=>a.register(credentials),response:USER,body:credentials},
    {method:'GET',path:'/user/logout',contract:'/user/logout',call:(a:MarketplaceApi)=>a.logout(),response:null,body:null},
    {method:'PATCH',path:'/user',contract:'/user',call:(a:MarketplaceApi)=>a.editUser({uuid:USER.uuid,username:'alice_1'}),response:USER,body:{uuid:USER.uuid,username:'alice_1'}},
    {method:'PATCH',path:'/user',contract:'/user',call:(a:MarketplaceApi)=>a.editUser({uuid:USER.uuid,password:credentials.password}),response:USER,body:{uuid:USER.uuid,password:credentials.password}},
    {method:'DELETE',path:'/user',contract:'/user',call:(a:MarketplaceApi)=>a.deleteUser(),response:null,body:null,code:204},
    {method:'GET',path:'/cart',contract:'/cart',call:(a:MarketplaceApi)=>a.listCart(),response:{owner:USER,items:CART},body:null},
    {method:'POST',path:'/cart',contract:'/cart',call:(a:MarketplaceApi)=>a.addToCart(PRODUCTS[0].uuid),response:null,body:{product:PRODUCTS[0].uuid,quantity:1}},
    {method:'POST',path:'/cart',contract:'/cart',call:(a:MarketplaceApi)=>a.addToCart(PRODUCTS[0].uuid,1000),response:null,body:{product:PRODUCTS[0].uuid,quantity:1000}},
    {method:'PATCH',path:'/cart?index=2',contract:'/cart',call:(a:MarketplaceApi)=>a.editCart(2,3),response:null,body:{quantity:3}},
    {method:'DELETE',path:'/cart?index=0',contract:'/cart',call:(a:MarketplaceApi)=>a.deleteCart(0),response:null,body:null},
    {method:'DELETE',path:'/cart/clear',contract:'/cart/clear',call:(a:MarketplaceApi)=>a.clearCart(),response:null,body:null}
  ];
  it.each(operations)('$method $path follows the contract',async op=>{
    const contract = Object.values(contractOperations).find(x=>x.path===op.contract && x.method===op.method);
    expect(contract?.success).toContain(op.code??200);
    const pending=op.call(api); const req=http.expectOne({method:op.method,url:base+op.path});
    expect(req.request.body).toEqual(op.body); expect(req.request.withCredentials).toBe(op.auth??true);
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush(op.response===null?null:JSON.stringify(op.response),{status:op.code??200,statusText:'OK'});
    expect(await pending).toEqual(op.response);
  });
  it.each([0,-1,1001,1.5,NaN,Infinity])('rejects invalid add quantity %s',q=>{expect(()=>api.addToCart(PRODUCTS[0].uuid,q)).toThrow();http.expectNone(base+'/cart');});
  it('rejects invalid UUID and empty user update',()=>{expect(()=>api.addToCart('bad',1)).toThrow();expect(()=>api.editUser({uuid:USER.uuid})).toThrow();});
  it('rejects invalid edit quantity',()=>expect(()=>api.editCart(0,0)).toThrow());
  it('preserves API status and JSON error',async()=>{const p=api.login(credentials);http.expectOne(base+'/user/login').flush('{"message":"Invalid credentials"}',{status:401,statusText:'Unauthorized'});await expect(p).rejects.toMatchObject({status:401,message:'Invalid credentials'});});
  it('preserves plain text error',async()=>{const p=api.health();http.expectOne(base+'/health').flush('offline',{status:503,statusText:'Unavailable'});await expect(p).rejects.toMatchObject({status:503,message:'offline'});});
  it('rejects malformed success JSON',async()=>{const p=api.health();http.expectOne(base+'/health').flush('not json');await expect(p).rejects.toMatchObject({status:200,message:'The API returned invalid JSON.'});});
  it('wraps network failures',async()=>{const p=api.health();http.expectOne(base+'/health').error(new ProgressEvent('error'));await expect(p).rejects.toMatchObject({status:0,message:expect.stringContaining('Could not reach the API')});});
});
