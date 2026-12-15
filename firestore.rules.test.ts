/**
 * Security Rules Verification Specification for Heritage AI ("Dirty Dozen" Payloads)
 * Intended for validation against Firebase Rules Unit Testing / Emulator Suite.
 */

export const dirtyDozenPayloads = [
  {
    name: 'Self-Verification Escalation on Create',
    path: '/inscriptions/ins_attack_1',
    operation: 'create',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      id: 'ins_attack_1',
      ownerId: 'user_a',
      verificationStatus: 'Expert Verified',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Owner Update to Expert Verified',
    path: '/inscriptions/ins_existing',
    operation: 'update',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      verificationStatus: 'Expert Verified',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Shadow Ghost Field Injection',
    path: '/inscriptions/ins_attack_3',
    operation: 'create',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      id: 'ins_attack_3',
      ownerId: 'user_a',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Cross-Owner Spoofing',
    path: '/inscriptions/ins_attack_4',
    operation: 'create',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      id: 'ins_attack_4',
      ownerId: 'user_b',
      verificationStatus: 'AI Generated',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Expert Self-Appointment',
    path: '/experts/user_a',
    operation: 'create',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      uid: 'user_a',
      displayName: 'Self Appointed',
      active: true,
      grantedBy: 'user_a',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Unverified Admin Email Spoof',
    path: '/experts/user_a',
    operation: 'create',
    actor: { uid: 'user_spoof', email: 'meekshipatel@gmail.com', email_verified: false },
    payload: {
      uid: 'user_a',
      displayName: 'Spoofed Expert',
      active: true,
      grantedBy: 'user_spoof',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'ID Poisoning with Oversized Path',
    path: `/inscriptions/${'a'.repeat(200)}`,
    operation: 'create',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: { id: 'a'.repeat(200), ownerId: 'user_a' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'PII Scraping on Other User Profile',
    path: '/users/user_b',
    operation: 'get',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Blanket List Scraping Without Owner or Verified Filter',
    path: '/inscriptions',
    operation: 'list',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Immutable Field Tampering',
    path: '/inscriptions/ins_existing',
    operation: 'update',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Backdated Client Timestamp',
    path: '/inscriptions/ins_attack_11',
    operation: 'create',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      id: 'ins_attack_11',
      ownerId: 'user_a',
      createdAt: '1999-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Terminal Expert Verified Lock Bypass by Owner',
    path: '/inscriptions/ins_verified',
    operation: 'update',
    actor: { uid: 'user_a', email: 'researcher@example.com', email_verified: true },
    payload: {
      editedTranscription: 'Tampered text after verification',
      verificationStatus: 'AI Generated',
    },
    expected: 'PERMISSION_DENIED',
  },
];
