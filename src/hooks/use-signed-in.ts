import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

/** Whether this browser holds a session; undefined until checked. For public pages only. */
export function useSignedIn(): boolean | undefined {
  const [signedIn, setSignedIn] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSignedIn(Boolean(data.session));
    });
    return () => {
      active = false;
    };
  }, []);
  return signedIn;
}
