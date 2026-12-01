import type {
  CreateUserRequest,
  OkResponse,
  SetUserPasswordRequest,
  UpdateUserRequest,
  UserSummary,
} from '@crm/shared';
import { request } from './request';

export const getUsers = () => request<UserSummary[]>('/users');

export const createUser = (body: CreateUserRequest) =>
  request<UserSummary>('/users', { method: 'POST', body: JSON.stringify(body) });

export const updateUser = (id: number, changes: UpdateUserRequest) =>
  request<UserSummary>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });

export const setUserPassword = (id: number, body: SetUserPasswordRequest) =>
  request<OkResponse>(`/users/${id}/password`, { method: 'PUT', body: JSON.stringify(body) });

export const deleteUser = (id: number) => request<OkResponse>(`/users/${id}`, { method: 'DELETE' });
