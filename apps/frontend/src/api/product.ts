import { apiClient } from "./client";

export const getProducts = async () => {
  const { data } = await apiClient.get("/products");
  return data;
};

export const createProduct = async (productData: any) => {
  const { data } = await apiClient.post("/products", productData);
  return data;
};

export const getProductBom = async (productId: string) => {
  const { data } = await apiClient.get(`/products/${productId}/bom`);
  return data;
};

export const updateProductBom = async (
  productId: string,
  items: Array<{ material_id: string; quantity_per_unit: number }>
) => {
  const { data } = await apiClient.put(`/products/${productId}/bom`, { items });
  return data;
};
