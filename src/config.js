import personal from 'virtual:personal';
import { BASE } from './config.base.js';

export const CONFIG = { ...BASE, ...personal, avatar: { ...BASE.avatar, ...personal.avatar } };
