import { apiClient } from "./client";

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  role_id: string;
  role_name: string;
}

export interface SystemRole {
  id: string;
  name: string;
  description?: string | null;
}

export async function getSystemUsers(): Promise<SystemUser[]> {
  const { data } = await apiClient.get("/users");
  return data;
}

export async function getSystemRoles(): Promise<SystemRole[]> {
  const { data } = await apiClient.get("/users/roles");
  return data;
}

export async function createSystemUser(payload: {
  name: string;
  email: string;
  password: string;
  role_id: string;
}): Promise<SystemUser> {
  const { data } = await apiClient.post("/users", payload);
  return data;
}

export async function updateSystemUser(
  id: string,
  payload: {
    name?: string;
    role_id?: string;
    is_active?: boolean;
    password?: string;
  }
): Promise<SystemUser> {
  const { data } = await apiClient.patch(`/users/${id}`, payload);
  return data;
}
