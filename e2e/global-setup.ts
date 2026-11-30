import { startStand, stopStand } from './stand.js';

export default async () => {
  try {
    await startStand();
  } catch (error) {
    await stopStand();
    throw error;
  }
};
