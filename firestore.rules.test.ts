/**
 * Firestore Security Rules Test Suite (Dirty Dozen + Multi-Provider OAuth & Whop Billing Verification)
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when emulator is active.
 */

export interface RulesTestCase {
  id: string;
  description: string;
  expect: 'ALLOW' | 'DENY';
  path: string;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
}

export const FIRESTORE_RULES_TEST_MATRIX: RulesTestCase[] = [
  { id: 'DD-01', description: 'Reject self-approved vip_requests on create', expect: 'DENY', path: 'vip_requests/user_a', op: 'create' },
  { id: 'DD-02', description: 'Reject status escalation pending -> approved on update by owner', expect: 'DENY', path: 'vip_requests/user_a', op: 'update' },
  { id: 'DD-03', description: 'Reject cross-user vip_requests write', expect: 'DENY', path: 'vip_requests/user_b', op: 'create' },
  { id: 'DD-04', description: 'Reject unverified admin email spoof', expect: 'DENY', path: 'vip_requests', op: 'list' },
  { id: 'DD-05', description: 'Reject shadow keys (isAdmin, plan) on vip_requests or billing', expect: 'DENY', path: 'users/user_a/billing/state', op: 'update' },
  { id: 'DD-06', description: 'Reject oversized note (>500 chars) or invalid ID poisoning', expect: 'DENY', path: 'vip_requests/user_a', op: 'create' },
  { id: 'DD-07', description: 'Reject user update once vip_requests status is approved/rejected', expect: 'DENY', path: 'vip_requests/user_a', op: 'update' },
  { id: 'DD-08', description: 'Reject role escalation to admin on users/{uid}', expect: 'DENY', path: 'users/user_a', op: 'create' },
  { id: 'DD-09', description: 'Reject blanket vip_requests or users list scrape by non-admin', expect: 'DENY', path: 'vip_requests', op: 'list' },
  { id: 'DD-10', description: 'Reject client-forged past timestamps instead of request.time', expect: 'DENY', path: 'users/user_a', op: 'create' },
  { id: 'DD-11', description: 'Reject mutating immutable uid/email/createdAt', expect: 'DENY', path: 'vip_requests/user_a', op: 'update' },
  { id: 'DD-12', description: 'Reject client write to /admins/{uid} or unverified pro billing unlock', expect: 'DENY', path: 'admins/user_a', op: 'create' },
  { id: 'DD-13', description: 'Reject unsupported billing provider or unverified password subcollection writes', expect: 'DENY', path: 'users/user_a/orders/ord_1', op: 'create' },
  { id: 'DD-14', description: 'Reject extending or mutating immutable trialStartedAt/trialEndsAt on billing update', expect: 'DENY', path: 'users/user_a/billing/state', op: 'update' },
  { id: 'DD-15', description: 'Reject trialEndsAt beyond 7 days from request.time on billing create', expect: 'DENY', path: 'users/user_a/billing/state', op: 'create' },
  { id: 'OK-01', description: 'Allow Facebook/Apple/Google OAuth user profile create & Whop trial billing state', expect: 'ALLOW', path: 'users/user_fb/billing/state', op: 'create' },
  { id: 'OK-02', description: 'Allow Whop order creation & verified mem_... pro billing state update', expect: 'ALLOW', path: 'users/user_fb/billing/state', op: 'update' },
  { id: 'OK-03', description: 'Allow verified owner admin to approve/revoke/delete vip_requests', expect: 'ALLOW', path: 'vip_requests/user_a', op: 'update' },
  { id: 'OK-04', description: 'Allow verified bootstrap owner admin to self-register /admins/{uid} and delete vip_requests', expect: 'ALLOW', path: 'admins/owner_uid', op: 'create' },
];
