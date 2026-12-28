import type { ChannelSurcharge, UpdateChannelSurchargeRequest } from '@crm/shared';
import { request } from './request';

/** How much Horoshop prices are above the base price, in percent. */
export const getChannelSurcharge = (): Promise<ChannelSurcharge> => request('/channel-surcharge');

export const setChannelSurcharge = (body: UpdateChannelSurchargeRequest): Promise<ChannelSurcharge> =>
  request('/channel-surcharge', { method: 'PUT', body: JSON.stringify(body) });
