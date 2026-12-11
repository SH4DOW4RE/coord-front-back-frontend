import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { USER } from '../shared/fixtures';
import { USERNAME_PATTERN,PASSWORD_PATTERN } from '../shared/format';
import { AccountComponent } from './account.component';

describe('Account component rendering (jsdom)',()=>{
  it('renders guest, authenticated profile and changed username',()=>{
    const f=TestBed.createComponent(AccountComponent);f.detectChanges();const root:HTMLElement=f.nativeElement;
    expect(root.querySelector<HTMLElement>('#signed-in-panel')!.hidden).toBe(true);
    f.componentRef.setInput('user',USER);f.detectChanges();expect(root.querySelector<HTMLElement>('#signed-out-panel')!.hidden).toBe(true);expect(root.querySelector('#profile-username')!.textContent).toBe(USER.username);expect(root.textContent).toContain(USER.uuid);
    f.componentRef.setInput('user',{...USER,username:'alice_1'});f.detectChanges();expect(root.querySelector('#profile-username')!.textContent).toBe('alice_1');
    f.componentRef.setInput('user',null);f.detectChanges();expect(root.querySelector<HTMLElement>('#signed-out-panel')!.hidden).toBe(false);
  });
  it('switches auth tabs and emits valid data only',()=>{
    const f=TestBed.createComponent(AccountComponent);f.detectChanges();const root:HTMLElement=f.nativeElement;const auth=vi.fn();f.componentInstance.auth.subscribe(auth);
    root.querySelector<HTMLButtonElement>('#register-tab')!.click();f.detectChanges();expect(root.querySelector('#auth-heading')!.textContent).toBe('Create an account');
    const u=root.querySelector<HTMLInputElement>('#auth-username')!,p=root.querySelector<HTMLInputElement>('#auth-password')!,form=root.querySelector<HTMLFormElement>('#auth-form')!;
    expect(u.pattern).toBe(USERNAME_PATTERN);expect(p.pattern).toBe(PASSWORD_PATTERN);
    u.value='bad';p.value='bad';form.dispatchEvent(new Event('submit',{cancelable:true}));expect(auth).not.toHaveBeenCalled();
    u.value='alice_1';p.value='abcdAB123!@';form.dispatchEvent(new Event('submit',{cancelable:true}));expect(auth).toHaveBeenCalledWith({mode:'register',username:'alice_1',password:'abcdAB123!@'});
    root.querySelector<HTMLButtonElement>('#login-tab')!.click();f.detectChanges();expect(root.querySelector('#auth-submit')!.textContent).toBe('Log in');
  });
  it('emits profile edits, logout and delete intents',()=>{
    const f=TestBed.createComponent(AccountComponent);f.componentRef.setInput('user',USER);f.detectChanges();const root:HTMLElement=f.nativeElement;
    const edit=vi.fn(),logout=vi.fn(),del=vi.fn();f.componentInstance.edit.subscribe(edit);f.componentInstance.logout.subscribe(logout);f.componentInstance.deleteAccount.subscribe(del);
    root.querySelector<HTMLInputElement>('#new-username')!.value='alice_1';root.querySelector('#username-form')!.dispatchEvent(new Event('submit',{cancelable:true}));expect(edit).toHaveBeenCalledWith({username:'alice_1'});
    root.querySelector<HTMLInputElement>('#new-password')!.value='abcdAB123!@';root.querySelector('#password-form')!.dispatchEvent(new Event('submit',{cancelable:true}));expect(edit).toHaveBeenCalledWith({password:'abcdAB123!@'});
    root.querySelector<HTMLButtonElement>('#logout-button')!.click();root.querySelector<HTMLButtonElement>('#delete-account')!.click();expect(logout).toHaveBeenCalledOnce();expect(del).toHaveBeenCalledOnce();
  });
});
