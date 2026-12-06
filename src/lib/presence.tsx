import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const OnlineContext = createContext<ReadonlySet<string>>(new Set());

/** Tells everyone this member has the site open, and keeps the list of who else does. Only member ids travel. */
export function OnlineProvider({ myId, children }: { myId: string; children: ReactNode }) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const channel = supabase.channel("online-members", { config: { presence: { key: myId } } });
    channel
      .on("presence", { event: "sync" }, () => setIds(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({});
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId]);

  return <OnlineContext.Provider value={ids}>{children}</OnlineContext.Provider>;
}

/** Ids of the members who have the site open right now. */
export const useOnlineIds = () => useContext(OnlineContext);
