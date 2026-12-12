import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { toast } from 'react-toastify';

import { API_URL, ApiRoute, HttpCode } from './const';
import { Token } from './utils';

const REQUEST_TIMEOUT = 5000;

export const createAPI = (onSessionExpired: () => void): AxiosInstance => {
  const api = axios.create({
    baseURL: API_URL,
    timeout: REQUEST_TIMEOUT,
  });

  api.interceptors.request.use(
    (config: AxiosRequestConfig) => {
      const token = Token.get();

      if (token && !(config.url === ApiRoute.Login && config.method === 'post')) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    }
  );

  api.interceptors.response.use(
    (response) => response,
    (error: AxiosError<{message: string}>) => {
      const { config, response } = error;
      const token = Token.get();
      if (response?.status === HttpCode.NoAuth && token && config.headers.Authorization === `Bearer ${token}`) {
        Token.drop();
        onSessionExpired();
        if (config.method === 'get' && config.url?.startsWith(ApiRoute.Offers)) {
          delete config.headers.Authorization;
          return api.request(config);
        }
        if (config.url === ApiRoute.Login) {
          return Promise.reject(error);
        }
      }
      const message = response?.data?.message || error.message;
      toast.error(message, { toastId: message });
      return Promise.reject(error);
    }
  );

  return api;
};
