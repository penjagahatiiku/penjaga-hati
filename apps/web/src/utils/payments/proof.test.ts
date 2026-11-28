import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  isAwaitingPaymentStatus,
  isRejectedPayment,
  isVerifiedPayment,
  paymentProofPath,
} from './proof';

describe('payment proof helpers', () => {
  it('keeps object path', () => {
    assert.equal(paymentProofPath('user-1/proof.jpg'), 'user-1/proof.jpg');
  });

  it('extracts path from public and signed URLs', () => {
    const host = 'project.supabase.co';
    assert.equal(
      paymentProofPath(
        `https://${host}/storage/v1/object/public/payment_proofs/user-1/proof.jpg?download=1`,
        host
      ),
      'user-1/proof.jpg'
    );
    assert.equal(
      paymentProofPath(
        `https://${host}/storage/v1/object/sign/payment_proofs/user-1/proof.jpg?token=x`,
        host
      ),
      'user-1/proof.jpg'
    );
  });

  it('rejects external host and traversal', () => {
    assert.equal(
      paymentProofPath('https://evil.example/payment_proofs/user-1/proof.jpg', 'project.supabase.co'),
      null
    );
    assert.equal(paymentProofPath('user-1/../secret.jpg'), null);
    assert.equal(paymentProofPath(null), null);
  });

  it('maps payment states', () => {
    assert.equal(isVerifiedPayment([{ status: 'verified' }]), true);
    assert.equal(isVerifiedPayment({ status: 'pending' }), false);
    assert.equal(isRejectedPayment({ status: 'rejected' }), true);
    assert.equal(isAwaitingPaymentStatus('submitted'), true);
  });
});
