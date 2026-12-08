const processes = ["新規", "GUP（AXCEL加入済）", "GUP（AXCEL未加入）", "他商材", "AXCEL加入済", "AXCEL未加入", "その他ストック"];
export const salesProcesses: Record<string, string[]> = {
  "IT営業活動": processes,
  "IT営業外活動": processes,
  "IT同行活動": processes,
};
export const companionExtras = [
  { id: "ntt_field", name: "NTT現場" },
  { id: "ntt_remote", name: "NTTリモート" },
  { id: "manufacturer", name: "メーカー" },
];
