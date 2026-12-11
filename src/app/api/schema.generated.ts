// Generated from schema/openapi.yaml by scripts/generate-api.mjs. Do not edit.
export interface components {
  schemas: {
    CartAddition: { product: components["schemas"]["UUIDv4"]; quantity: number; };
    CartError_Empty: components["schemas"]["Error"];
    CartError_NotFound: components["schemas"]["Error"];
    CartModel: { owner: components["schemas"]["UserModel_Read"]; items: Array<components["schemas"]["PoductModel_Quantified"]>; };
    CartQuantityUpdate: { quantity: number; };
    ClothingColor: "black" | "white" | "gray" | "red" | "blue" | "green" | "yellow" | "orange" | "purple" | "pink" | "brown";
    ClothingItemName: "T-Shirt" | "Polo Shirt" | "Sweater" | "Hoodie" | "Sweatshirt" | "Jacket" | "Coat" | "Jeans" | "Trousers" | "Shorts" | "Dress" | "Skirt" | "Shirt" | "Cardigan";
    ClothingSize: "XXS" | "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL" | "4XL";
    Error: { code: number; message: string; };
    Error_Unexpected: components["schemas"]["Error"];
    Health: { status: string; };
    Password: string;
    PoductModel_Quantified: { quantity: number; } & components["schemas"]["ProductModel"];
    Price: number;
    ProductError_Empty: components["schemas"]["Error"];
    ProductError_NotFound: components["schemas"]["Error"];
    ProductModel: { uuid: components["schemas"]["UUIDv4"]; seller: components["schemas"]["UserModel_Read"]; name: components["schemas"]["ClothingItemName"]; images: Array<components["schemas"]["UUIDv4"]>; stock: components["schemas"]["Stock"]; price: components["schemas"]["Price"]; sizes: Array<components["schemas"]["ClothingSize"]>; colors: Array<components["schemas"]["ClothingColor"]>; };
    Stock: number;
    UUIDv4: string;
    UserError_Duplicate: components["schemas"]["Error"];
    UserError_Login: components["schemas"]["Error"];
    UserModel_Login: { username: components["schemas"]["Username"]; password: components["schemas"]["Password"]; };
    UserModel_Partial: { uuid: components["schemas"]["UUIDv4"]; username?: components["schemas"]["Username"]; password?: components["schemas"]["Password"]; };
    UserModel_Read: { uuid: components["schemas"]["UUIDv4"]; username: components["schemas"]["Username"]; };
    Username: string;
  };
}

export const contractOperations = {
  Cart_list: { method: "GET", path: "/cart", success: [200] },
  Cart_add_to_cart: { method: "POST", path: "/cart", success: [200] },
  Cart_edit: { method: "PATCH", path: "/cart", success: [200] },
  Cart_delete: { method: "DELETE", path: "/cart", success: [200] },
  Cart_clear: { method: "DELETE", path: "/cart/clear", success: [200] },
  Utils_health: { method: "GET", path: "/health", success: [200] },
  Products_list: { method: "GET", path: "/products", success: [200] },
  Products_search_by_name: { method: "GET", path: "/products/search", success: [200] },
  Products_get_product: { method: "GET", path: "/products/{id}", success: [200] },
  Users_edit: { method: "PATCH", path: "/user", success: [200] },
  Users_delete: { method: "DELETE", path: "/user", success: [204] },
  Users_login: { method: "POST", path: "/user/login", success: [200] },
  Users_logout: { method: "GET", path: "/user/logout", success: [200] },
  Users_register: { method: "POST", path: "/user/register", success: [200] },
} as const;

export const contractConstraints = {
  usernamePattern: "^[a-z][a-z0-9_]{4,15}$",
  passwordPattern: "^[a-z]{4,8}[A-Z]{2,4}[0-9]{3,5}[!@#$%]{2,4}$",
  uuidPattern: "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$",
  addQuantity: {"minimum":1,"maximum":1000},
  editQuantity: {"minimum":1,"maximum":1000},
  developmentUrl: "http://localhost:9999",
} as const;
