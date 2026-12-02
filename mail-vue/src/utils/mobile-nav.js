import { hasPerm } from '@/perm/perm.js';

export const MANAGE_NAV_ITEMS = [
  { name: 'analysis', labelKey: 'analytics', icon: 'fluent:data-pie-20-regular', perm: 'analysis:query' },
  { name: 'user', labelKey: 'allUsers', icon: 'si:user-alt-2-line', perm: 'user:query' },
  { name: 'all-email', labelKey: 'allMail', icon: 'fluent:mail-list-28-regular', perm: 'all-email:query' },
  { name: 'role', labelKey: 'permissions', icon: 'fluent:lock-closed-16-regular', perm: 'role:query' },
  { name: 'reg-key', labelKey: 'inviteCode', icon: 'fluent:fingerprint-20-filled', perm: 'reg-key:query' },
  { name: 'sys-setting', labelKey: 'SystemSettings', icon: 'eos-icons:system-ok-outlined', perm: 'setting:query' }
];

export const MANAGE_ROUTE_NAMES = new Set(MANAGE_NAV_ITEMS.map(item => item.name));

export function getPermittedManageItems() {
  return MANAGE_NAV_ITEMS.filter(item => hasPerm(item.perm));
}
