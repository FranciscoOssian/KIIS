import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { url, target_language } = await request.json();
    
    const rewebUrl = process.env.REWEB_URL || 'http://localhost:8000';
    const rewebToken = process.env.REWEB_API_TOKEN;
    if (!rewebToken) return NextResponse.json({ error: 'Missing REWEB_API_TOKEN' }, { status: 500 });

    const response = await fetch(`${rewebUrl}/restruct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${rewebToken}`,
      },
      body: JSON.stringify({ url, target_language }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json({ error: `ReWeb error: ${errorText}` }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
