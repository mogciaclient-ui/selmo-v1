import { getCurrentUser } from '@/lib/auth/get-current-user';

export async function GET(request: Request) {
  if (!await getCurrentUser()) return Response.json({ message: 'ログインし直してください。' }, { status: 401 });
  const code = new URL(request.url).searchParams.get('code') ?? '';
  if (!/^[0-9]{7}$/.test(code)) return Response.json({ message: '郵便番号は7桁で入力してください。' }, { status: 400 });
  try {
    // API specification: https://zip-cloud.appspot.com/doc/api
    const response = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${code}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Postal lookup failed');
    const body = await response.json();
    if (body.status !== 200) throw new Error('Postal lookup failed');
    const addresses = (Array.isArray(body.results) ? body.results : []).filter((row: Record<string, unknown>) => row.zipcode === code && ['address1', 'address2', 'address3'].every(key => typeof row[key] === 'string')).map((row: { address1: string; address2: string; address3: string }) => ({ prefecture: row.address1, address: row.address2 + row.address3 }));
    return Response.json({ addresses });
  } catch {
    return Response.json({ message: '住所を取得できませんでした。再検索するか、住所を直接入力してください。' }, { status: 502 });
  }
}
