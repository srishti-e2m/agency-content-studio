"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { callTool } from "../lib/api";

/**
 * Manages authoritative client discovery (list_clients) and brand profile syncing (get_client)
 * without ever clearing or overwriting draft/composer workspace state.
 */
export function useClientSync({ authenticated, activeClientId, liveSync, onUnauthorized }) {
  const [liveClients, setLiveClients] = useState([]);
  const [profilesByClient, setProfilesByClient] = useState({});
  const [missingClients, setMissingClients] = useState({});
  const [connectionState, setConnectionState] = useState("unverified"); // unverified | syncing | connected | failed | disconnected
  const [syncError, setSyncError] = useState("");
  const [lastSynced, setLastSynced] = useState("");

  const inFlightRef = useRef(false);
  const abortRef = useRef(null);
  const reqSeqRef = useRef(0);

  const syncNow = useCallback(
    async (targetClientId = activeClientId, { quiet = false } = {}) => {
      if (!authenticated) return;
      if (inFlightRef.current && quiet) return;

      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;
      const mySeq = ++reqSeqRef.current;

      if (!quiet) setConnectionState("syncing");
      setSyncError("");

      try {
        const list = await callTool("list_clients", {}, { signal: controller.signal });
        if (mySeq !== reqSeqRef.current) return;
        if (Array.isArray(list)) setLiveClients(list);

        if (targetClientId) {
          try {
            const prof = await callTool(
              "get_client",
              { client_id: targetClientId },
              { signal: controller.signal }
            );
            if (mySeq !== reqSeqRef.current) return;
            setProfilesByClient((prev) => ({ ...prev, [targetClientId]: prof }));
            setMissingClients((prev) => ({ ...prev, [targetClientId]: false }));
          } catch (err) {
            if (err?.name === "AbortError" || mySeq !== reqSeqRef.current) return;
            if ((err.message || "").includes("Unknown client")) {
              setMissingClients((prev) => ({ ...prev, [targetClientId]: true }));
            } else {
              throw err;
            }
          }
        }

        setConnectionState("connected");
        setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      } catch (err) {
        if (err?.name === "AbortError" || mySeq !== reqSeqRef.current) return;
        if (err?.status === 401) {
          setConnectionState("disconnected");
          onUnauthorized?.();
          return;
        }
        setConnectionState("failed");
        setSyncError(err.message || "Could not sync with server.");
      } finally {
        if (mySeq === reqSeqRef.current) {
          inFlightRef.current = false;
        }
      }
    },
    [authenticated, activeClientId, onUnauthorized]
  );

  useEffect(() => {
    if (!authenticated) {
      setConnectionState("disconnected");
      return;
    }
    syncNow(activeClientId);
    return () => abortRef.current?.abort();
  }, [authenticated, activeClientId, syncNow]);

  useEffect(() => {
    if (!authenticated || !liveSync) return;

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncNow(activeClientId, { quiet: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncNow(activeClientId, { quiet: true });
      }
    }, 10000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(timer);
    };
  }, [authenticated, liveSync, activeClientId, syncNow]);

  return {
    liveClients,
    profilesByClient,
    missingClients,
    connectionState,
    syncError,
    lastSynced,
    syncNow,
  };
}
