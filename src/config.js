import personale from 'virtual:personale';
import { BASE } from './config.base.js';

export const CONFIG = { ...BASE, ...personale, avatar: { ...BASE.avatar, ...personale.avatar } };
