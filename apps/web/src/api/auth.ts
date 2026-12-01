import type { ChangeOwnPasswordRequest, CurrentUser, LoginRequest, OkResponse } from '@crm/shared';
import { request } from './request';

export const login = (body: LoginRequest) =>
  request<CurrentUser>('/auth/login', { method: 'POST', body: JSON.stringify(body) });

export const logout = () => request<OkResponse>('/auth/logout', { method: 'POST' });

export const getMe = () => request<CurrentUser>('/auth/me');

export const changeOwnPassword = (body: ChangeOwnPasswordRequest) =>
  request<OkResponse>('/auth/password', { method: 'POST', body: JSON.stringify(body) });
