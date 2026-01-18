import { NextResponse } from 'next/server'

/**
 * Reports which search sources are configured (server env only).
 * Never returns or leaks actual key values.
 */
export async function GET() {
  const sam = !!(process.env.SAM_API_KEY ?? '').trim()
  const grants = !!(process.env.GRANTS_API_KEY ?? '').trim()
  return NextResponse.json({
    federalRegister: true,
    sam,
    grants,
  })
}
