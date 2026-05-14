import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AppSettings {
  app_name: string;
  logo_url: string | null;
  login_image_url: string | null;
  background_url: string | null;
  card_text_color: string;
  card_bg_color: string;
}

const DEFAULTS: AppSettings = {
  app_name: "Conferência de Devolução",
  logo_url: null,
  login_image_url: null,
  background_url: null,
  card_text_color: "#ffffff",
  card_bg_color: "#1e293b",
};

// ---- Singleton store: 1 fetch + 1 realtime channel para todo o app ----
type Listener = (s: AppSettings, loading: boolean) => void;
let _settings: AppSettings = DEFAULTS;
let _loading = true;
let _initialized = false;
let _channel: ReturnType<typeof supabase.channel> | null = null;
const _listeners = new Set<Listener>();

const _emit = () => {
  _listeners.forEach((l) => l(_settings, _loading));
};

const _refresh = async () => {
  const { data } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
  if (data) _settings = { ...DEFAULTS, ...(data as Partial<AppSettings>) };
  _loading = false;
  _emit();
};

const _ensureInit = () => {
  if (_initialized) return;
  _initialized = true;
  _refresh();
  _channel = supabase
    .channel("app_settings_singleton")
    .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, () => _refresh())
    .subscribe();
};

export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(_settings);
  const [loading, setLoading] = useState<boolean>(_loading);

  useEffect(() => {
    _ensureInit();
    const listener: Listener = (s, l) => {
      setSettings(s);
      setLoading(l);
    };
    _listeners.add(listener);
    // sincroniza com o estado mais recente ao montar
    listener(_settings, _loading);
    return () => {
      _listeners.delete(listener);
    };
  }, []);

  return { settings, loading, refresh: _refresh };
}
