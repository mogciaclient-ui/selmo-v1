// Show only the municipality portion of a customer's address. An address
// without a recognizable municipality remains unset rather than leaking streets.
export function customerMunicipality(address:string|null|undefined):string {
  const value=(address??'').normalize('NFKC').trim()
    .replace(/^〒?\s*\d{3}[-−ー]?\d{4}\s*/,'')
    .replace(/^(北海道|東京都|京都府|大阪府|.{2,3}県)\s*/,'');
  const county=value.match(/^(.+?郡[^市区]*?[町村](?![町村]))/);
  if(county)return county[1];
  const city=value.match(/^(.+?市市?)/);
  if(city)return city[1];
  const ward=value.match(/^(.+?区)/);
  if(ward)return ward[1];
  return value.match(/^(.+?[町村])/)?.[1]??'';
}
