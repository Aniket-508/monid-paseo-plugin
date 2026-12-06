import { useRpc, type PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { z } from "zod";
import { approveRpc, readQuoteRpc, type Quote, type QuoteView, type timelineQuote } from "../shared/monid";
import { ResultCards } from "./result-cards";
import { Button, errorMessage, ErrorText, estimateLabel, formatMoney, InlineControl, JsonBlock, PrivacyControl, StatusPill, type Theme, useMonidStyles } from "./ui";

const POLL_MS = 2_000;
const layout = StyleSheet.create({
  spread: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 },
  heading: { flexBasis: 160, flexGrow: 1, minWidth: 0, gap: 2 },
});

function useExpiry(expiresAt: number | undefined) {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (expiresAt === undefined) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      setElapsed(true);
      return;
    }
    const timer = setTimeout(() => setElapsed(true), remaining);
    return () => clearTimeout(timer);
  }, [expiresAt]);
  return elapsed || (expiresAt !== undefined && expiresAt <= Date.now());
}

export function QuoteCard({ id, initialQuote, theme, onBack }: {
  id: string;
  initialQuote?: Quote;
  theme: Theme;
  onBack?: () => void;
}) {
  const styles = useMonidStyles(theme);
  const [hideIdentifiers, setHideIdentifiers] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const read = useRpc(readQuoteRpc);
  const approve = useRpc(approveRpc);
  const cache = useQueryClient();
  const queryKey = ["monid", "quote", id] as const;
  const queryFilter = { queryKey, exact: true };
  const mutationKey = [...queryKey, "approve"] as const;
  const mutationFilter = { mutationKey, exact: true };

  const quoteRead = useQuery<QuoteView>({
    queryKey,
    queryFn: () => read({ id }),
    initialData: initialQuote && { state: "pending", quote: initialQuote },
    retry: false,
    networkMode: "always",
    refetchInterval({ state }) {
      return state.status !== "error" && (state.data?.state === "running" || state.data?.state === "submitting")
        ? POLL_MS : false;
    },
  });
  const view = quoteRead.data;
  const expired = useExpiry(view?.state === "pending" ? view.quote.expiresAt : undefined);

  const approval = useMutation({
    mutationKey,
    retry: false,
    networkMode: "always",
    async mutationFn() {
      // A read started before approval must not overwrite the authoritative approval result.
      await cache.cancelQueries(queryFilter);
      try {
        const next = await approve({ id });
        await cache.cancelQueries(queryFilter);
        cache.setQueryData(queryKey, next);
        return next;
      } catch (error) {
        // A transport failure does not say whether Monid saw the request. Read, never resubmit.
        void cache.invalidateQueries(queryFilter);
        throw error;
      }
    },
  });
  const [attempt] = useMutationState({ filters: mutationFilter, select: (mutation) => mutation.state });
  const approving = attempt?.status === "pending";

  function run() {
    const latest = cache.getQueryData<QuoteView>(queryKey);
    if (latest?.state !== "pending" || latest.quote.expiresAt <= Date.now() ||
        cache.getQueryState(queryKey)?.status === "error" ||
        cache.getMutationCache().find(mutationFilter)) return;
    approval.mutate();
  }

  const receipt = view && "receipt" in view ? view.receipt : undefined;
  const status = (() => {
    if (approving) return "Submitting approval…";
    switch (view?.state) {
      case "pending": return expired ? "Expired" : "Awaiting approval";
      case "expired": return "Expired";
      case "submitting": return "Submitting to Monid…";
      case "running": return "Run in progress";
      case "finished": return "Run finished";
      case "uncertain": return "Submission uncertain";
      default: return quoteRead.isError ? "Quote unavailable" : "Loading quote…";
    }
  })();
  const tone = receipt?.status === "COMPLETED" && (receipt.httpStatus ?? 0) < 400 ? "success"
    : receipt && view?.state === "finished" ? "danger"
      : approving || view?.state === "running" || view?.state === "submitting" ? "active"
        : view?.state === "pending" || view?.state === "expired" || view?.state === "uncertain" ? "warning" : "neutral";
  const canApprove = view?.state === "pending" && !expired && !attempt;

  return (
    <View style={styles.card}>
      <View style={layout.spread}>
        <View style={layout.heading}>
          {view && <Text style={styles.label}>Monid quote</Text>}
          <Text accessibilityRole="header" style={styles.title}>{view ? view.quote.provider : "Monid quote"}</Text>
          {view && <Text selectable style={styles.muted}>{view.quote.endpoint}</Text>}
        </View>
        <StatusPill styles={styles} label={status} tone={tone} />
      </View>
      {attempt?.status === "error" && (
        <ErrorText styles={styles}>{`Approval failed: ${errorMessage(attempt.error)}`}</ErrorText>
      )}
      {quoteRead.isError && (
        <>
          <ErrorText styles={styles}>{`Could not read quote: ${errorMessage(quoteRead.error)}`}</ErrorText>
          <Button styles={styles} small label="Refresh quote" disabled={quoteRead.isFetching} onPress={() => { void quoteRead.refetch(); }} />
        </>
      )}
      {view && (
        <>
          <View style={layout.spread}>
            <Text selectable={!hideIdentifiers} style={styles.muted}>Workspace: {hideIdentifiers ? "Hidden" : view.quote.workspace}</Text>
            <PrivacyControl styles={styles} hidden={hideIdentifiers} onToggle={() => setHideIdentifiers(!hideIdentifiers)} />
          </View>
          {view.state === "pending" && <Text style={styles.muted}>Quote expiry: {new Date(view.quote.expiresAt).toISOString()}</Text>}
          {view.state === "pending" || showInput ? <JsonBlock styles={styles} label="Exact input" value={view.quote.input} /> : null}
          {view.state !== "pending" && <InlineControl styles={styles} icon="Code" label={showInput ? "Hide input JSON" : "Exact input JSON"}
            expanded={showInput} onPress={() => setShowInput(!showInput)} />}
          <View style={[styles.rule, layout.spread]}>
            <View style={styles.metric}>
              <Text style={styles.label}>Monid estimate</Text>
              <Text style={[styles.amount, view.quote.estimate.value === 0 && { color: styles.badges.success.fg }]}>{estimateLabel(view.quote.estimate)}</Text>
              <Text style={styles.muted}>{canApprove ? "Approval sends this exact input. The estimate is not a spending cap." : "Estimate only."}</Text>
            </View>
            {receipt && <View style={styles.metric}>
              <Text style={styles.label}>Reported charge</Text>
              <Text style={receipt.charge === null ? styles.text : styles.amount}>{receipt.charge === null ? "Not reported" : formatMoney(receipt.charge)}</Text>
            </View>}
            {canApprove && <Button styles={styles} primary label="Approve and run" disabled={quoteRead.isError} onPress={run} />}
          </View>
          {view.state === "uncertain" && (
            <ErrorText styles={styles}>Monid may have received this run. Do not resubmit; check Monid for the outcome.</ErrorText>
          )}
          {view.state === "pending" && attempt?.status === "error" && (
            <Text style={styles.muted}>This quote cannot be approved again here. If Monid did not receive a run, return to the input and create a new quote.</Text>
          )}
          {receipt && (
            <View style={[styles.rule, styles.list]}>
              <InlineControl styles={styles} icon="Receipt" label={showReceipt ? "Hide receipt" : "Receipt details"}
                expanded={showReceipt} onPress={() => setShowReceipt(!showReceipt)} />
              {showReceipt && <View style={styles.list}>
                <Text selectable={!hideIdentifiers} style={styles.muted}>Run ID: {hideIdentifiers ? "Hidden" : receipt.runId}</Text>
                <Text accessibilityLiveRegion="polite" selectable style={styles.muted}>Run status: {receipt.status}</Text>
                {receipt.httpStatus !== undefined && <Text style={styles.muted}>HTTP status: {receipt.httpStatus}</Text>}
              </View>}
              {receipt.error && <ErrorText styles={styles}>{receipt.error}</ErrorText>}
              {receipt.result !== undefined && (
                <ResultCards
                  key={`${receipt.runId}:${hideIdentifiers}`}
                  styles={styles}
                  value={receipt.result}
                  requireReveal={hideIdentifiers}
                />
              )}
            </View>
          )}
        </>
      )}
      {onBack && <Button styles={styles} small ghost icon="ArrowLeft" label="Back to endpoint input" disabled={approving} onPress={onBack} />}
    </View>
  );
}

export function TimelineQuoteCard({ item, theme }: PluginTimelineItemProps<z.output<typeof timelineQuote>>) {
  return <QuoteCard key={item.data.id} id={item.data.id} theme={theme} />;
}
