import { useEffect, useState } from 'react';
import { membershipApi, type MembershipInfo } from '../../api/client';

let cached: MembershipInfo | null = null;

/** locked = блокировка включена на сервере и пользователь не подписчик. */
export function useMembership() {
  const [info, setInfo] = useState<MembershipInfo | null>(cached);
  useEffect(() => {
    if (cached) return;
    let alive = true;
    membershipApi.get().then(m => { cached = m; if (alive) setInfo(m); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return { info, locked: !!info && info.enforced && !info.member };
}
