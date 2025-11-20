import { NextResponse } from 'next/server';

// Sample transfer programs - replace with your actual data source
const transferPrograms: string[] = [
  "Chase Ultimate Rewards",
  "American Express Membership Rewards",
  "Capital One Miles",
  "Citi ThankYou Points",
  "Wells Fargo Go Far Rewards",
  "Bank of America Travel Rewards"
];

export async function GET() {
  try {
    return NextResponse.json({ programs: transferPrograms });
  } catch (error) {
    console.error('Error in /api/transfer-programs:', error);
    return NextResponse.json(
      { error: 'Failed to fetch transfer programs' },
      { status: 500 }
    );
  }
}