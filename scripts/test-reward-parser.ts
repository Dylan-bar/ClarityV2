import { parseRewardType } from '../lib/reward-type-parser';

const testCases = [
  {
    desc: "4% back at grocery stores",
    currency: undefined,
    expected: "cashback"
  },
  {
    desc: "Automatic 2% cash back at grocery stores",
    currency: undefined,
    expected: "cashback"
  },
  {
    desc: "4x points on travel",
    currency: undefined,
    expected: "points"
  },
  {
    desc: "Earn triple points for restaurants",
    currency: undefined,
    expected: "points"
  },
  {
    desc: "5x miles on flights",
    currency: undefined,
    expected: "points"
  },
  {
    desc: "3% back on gas",
    currency: undefined,
    expected: "cashback"
  },
  {
    desc: "2x points per dollar spent",
    currency: undefined,
    expected: "points"
  },
  {
    desc: undefined,
    currency: "cashback",
    expected: "cashback"
  },
  {
    desc: undefined,
    currency: "points",
    expected: "points"
  }
];

console.log('🧪 Testing Reward Type Parser\n');

let passed = 0;
let failed = 0;

testCases.forEach((test, index) => {
  const result = parseRewardType(test.desc, test.currency);
  const success = result === test.expected;

  if (success) {
    passed++;
    console.log(`✅ Test ${index + 1}: PASS`);
  } else {
    failed++;
    console.log(`❌ Test ${index + 1}: FAIL`);
    console.log(`   Description: "${test.desc}"`);
    console.log(`   Currency: ${test.currency}`);
    console.log(`   Expected: ${test.expected}, Got: ${result}`);
  }
});

console.log(`\n📊 Results: ${passed} passed, ${failed} failed`);

if (failed === 0) {
  console.log('🎉 All tests passed!');
  process.exit(0);
} else {
  console.log('❌ Some tests failed!');
  process.exit(1);
}
