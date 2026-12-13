import { apiClient } from "./client";

export const getProductionOrders = async () => {
  const { data } = await apiClient.get("/production");
  return data;
};

export const getProductionOrderDetails = async (id: string) => {
  const { data } = await apiClient.get(`/production/${id}`);
  return data;
};

export const createProductionOrder = async (prodoData: any) => {
  const { data } = await apiClient.post("/production", prodoData);
  return data;
};

export const checkAvailability = async (id: string) => {
  const { data } = await apiClient.get(`/production/${id}/availability`);
  return data;
};

export const reserveMaterials = async (id: string) => {
  const { data } = await apiClient.post(`/production/${id}/reserve`);
  return data;
};

export interface RecordProductionOptions {
  is_final?: boolean;
  shift_label?: string;
  release_unused_materials?: boolean;
}

export const recordProduction = async (
  id: string,
  actual_quantity_produced: number,
  options?: RecordProductionOptions
) => {
  const { data } = await apiClient.post(`/production/${id}/record`, {
    actual_quantity_produced,
    ...(options?.is_final !== undefined ? { is_final: options.is_final } : {}),
    ...(options?.shift_label ? { shift_label: options.shift_label } : {}),
    ...(options?.release_unused_materials !== undefined
      ? { release_unused_materials: options.release_unused_materials }
      : {}),
  });
  return data;
};

export const cancelProductionOrder = async (id: string) => {
  const { data } = await apiClient.post(`/production/${id}/cancel`);
  return data;
};
