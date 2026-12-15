import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOrderBreakdown, isValidOrderTransition } from './commerce.ts';
import {
  escapeXml,
  isSafeAssetUrl,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidPasswordInput,
  sanitizeRedirectPath,
} from './security.ts';

test('calculateOrderBreakdown separates delivered revenue from pending COD pipeline and excludes cancelled orders', () => {
  const breakdown = calculateOrderBreakdown([
    { status: 'delivered', total_amount_inr: 650 },
    { status: 'delivered', total_amount_inr: 350 },
    { status: 'pending', total_amount_inr: 499 },
    { status: 'confirmed', total_amount_inr: 399 },
    { status: 'dispatched', total_amount_inr: 299 },
    { status: 'cancelled', total_amount_inr: 1200 },
  ]);

  assert.equal(breakdown.totalOrders, 6);
  assert.equal(breakdown.deliveredOrders, 2);
  assert.equal(breakdown.pendingOrders, 1);
  assert.equal(breakdown.confirmedOrders, 1);
  assert.equal(breakdown.dispatchedOrders, 1);
  assert.equal(breakdown.cancelledOrders, 1);
  assert.equal(breakdown.deliveredRevenueInr, 1000);
  assert.equal(breakdown.codRevenueInr, 1000);
  assert.equal(breakdown.pendingPipelineInr, 1197);
});

test('isValidOrderTransition enforces valid forward workflow and prevents terminal reversals', () => {
  assert.equal(isValidOrderTransition('pending', 'confirmed'), true);
  assert.equal(isValidOrderTransition('pending', 'cancelled'), true);
  assert.equal(isValidOrderTransition('confirmed', 'dispatched'), true);
  assert.equal(isValidOrderTransition('dispatched', 'delivered'), true);
  assert.equal(isValidOrderTransition('delivered', 'delivered'), true);

  assert.equal(isValidOrderTransition('delivered', 'cancelled'), false);
  assert.equal(isValidOrderTransition('cancelled', 'confirmed'), false);
  assert.equal(isValidOrderTransition('dispatched', 'pending'), false);
});

test('sanitizeRedirectPath blocks open redirects and protocol-relative targets', () => {
  assert.equal(sanitizeRedirectPath('/account'), '/account');
  assert.equal(sanitizeRedirectPath('/books/telangana-ssc?opened=1'), '/books/telangana-ssc?opened=1');

  assert.equal(sanitizeRedirectPath('//evil.com'), '/account');
  assert.equal(sanitizeRedirectPath('https://evil.com/phish'), '/account');
  assert.equal(sanitizeRedirectPath('/\\evil.com'), '/account');
  assert.equal(sanitizeRedirectPath('javascript:alert(1)'), '/account');
});

test('isSafeAssetUrl rejects javascript and data URIs while allowing http/https/relative paths', () => {
  assert.equal(isSafeAssetUrl('/assets/cover.jpg'), true);
  assert.equal(isSafeAssetUrl('https://cdn.example.com/book.png'), true);
  assert.equal(isSafeAssetUrl(''), true);

  assert.equal(isSafeAssetUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAssetUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeAssetUrl('//evil.com/x.png'), false);
});

test('isValidPasswordInput requires >= 8 chars with letter and number', () => {
  assert.equal(isValidPasswordInput('short1').valid, false);
  assert.equal(isValidPasswordInput('onlyletters').valid, false);
  assert.equal(isValidPasswordInput('123456789').valid, false);
  assert.equal(isValidPasswordInput('Reader2026!').valid, true);
});

test('isValidIndianPhone, isValidIndianPincode, and escapeXml validate store inputs', () => {
  assert.equal(isValidIndianPhone('+91 8688251268'), true);
  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('12345'), false);

  assert.equal(isValidIndianPincode('500023'), true);
  assert.equal(isValidIndianPincode('000001'), false);
  assert.equal(isValidIndianPincode('50002'), false);

  assert.equal(escapeXml('<book title="A & B">'), '&lt;book title=&quot;A &amp; B&quot;&gt;');
});
