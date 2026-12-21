export function encodeCsv(rows:unknown[][]){
 return '\uFEFF'+rows.map(row=>row.map(cell=>{
  let value=String(cell??'');
  if(/^[\s]*[=+@\-]|^[\t\r\n]/.test(value))value="'"+value;
  return '"'+value.replaceAll('"','""')+'"';
 }).join(',')).join('\r\n');
}
