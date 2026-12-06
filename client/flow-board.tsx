import { usePaseo, useRpc } from "@getpaseo/plugin/client";
import { Icon, ProviderIcon, ScrollView, TextInput } from "@getpaseo/plugin/client/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  flowApproveRpc, flowListRpc, flowPlanRpc, flowPlanningRpc, flowProvidersRpc, flowReadRpc, flowResultRpc,
  type BoardStep, type FlowBoard,
} from "../shared/flow";
import { ResultCards } from "./result-cards";
import {
  Bone, Button, ErrorText, InlineControl, JsonBlock, Notice, PrivacyControl, ScreenBody, SkeletonGroup, StatusPill, errorMessage, estimateLabel, formatMoney, space,
  useMonidStyles, useSkeletonPulse, type Theme,
} from "./ui";

const queryOptions = { networkMode: "always", retry: false } as const;
const listKey = ["monid", "flow", "list"] as const;
const boardLabels = {
  review: "Awaiting approval", expired: "Expired", running: "Running", completed: "Completed", failed: "Needs attention", interrupted: "Interrupted",
};
const stepLabels = { pending: "Waiting", running: "Running", completed: "Completed", failed: "Failed", skipped: "Skipped" };
const boardTones = { review: "warning", expired: "warning", running: "active", completed: "success", failed: "danger", interrupted: "warning" } as const;
const stepTones = { pending: "neutral", running: "active", completed: "success", failed: "danger", skipped: "warning" } as const;
function savedAt(ms: number) {
  const date = new Date(ms);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? `Today, ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

const layout = StyleSheet.create({
  intro: { gap: space[1] },
  section: { gap: space[3] },
  field: { gap: space[2] },
  editor: { minHeight: 96, paddingVertical: space[2], textAlignVertical: "top" },
  headingRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space[3], justifyContent: "space-between" },
  headingCopy: { flexGrow: 1, flexBasis: 220, minWidth: 0, gap: space[1.5] },
  columns: { flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", gap: space[3] },
  column: { flexBasis: 280, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  stage: { gap: space[3] },
  stageIcon: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  spaced: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space[3] },
  stepHead: { flexDirection: "row", alignItems: "flex-start", gap: space[3] },
  stepTitle: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  stepMeta: { flexDirection: "row", alignItems: "center", gap: space[2] },
  inputRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  inputKey: { width: 112, flexShrink: 0 },
  inputLinked: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space[1] },
  // The step body grows so the action row sits at the bottom of every card in a stage.
  stepBody: { flexGrow: 1, gap: space[3] },
  // Muted text beside a heading takes the heading's 20px line so both centre on the same axis.
  inlineMeta: { lineHeight: 20 },
  back: { marginLeft: -space[2], marginBottom: -space[3] },
  foldToggle: { alignSelf: "flex-start", marginLeft: -space[2] },
  footerNote: { flexShrink: 1, flexBasis: 220, flexGrow: 1 },
  trigger: { flexDirection: "row", alignItems: "center", gap: space[2], minHeight: 32, paddingHorizontal: space[3], paddingVertical: space[1.5], borderRadius: 8 },
  triggerText: { flex: 1, minWidth: 0 },
  picker: { borderWidth: 1, borderRadius: 8, overflow: "hidden" },
  pickerSearch: { borderBottomWidth: 1, padding: space[2] },
  pickerList: { maxHeight: 264 },
  pickerListContent: { padding: space[1] },
  // Rows grow to two lines when a model shows its ID; icons sit at the top, nudged so they centre
  // on the first 20px text line ((20 - 16) / 2).
  option: { flexDirection: "row", alignItems: "flex-start", gap: space[3], paddingHorizontal: space[2], paddingVertical: space[1.5], borderRadius: 6 },
  optionIcon: { marginTop: 2 },
  optionText: { flex: 1, minWidth: 0, gap: 1 },
  empty: { padding: space[3] },
  rows: { padding: 0, gap: 0, overflow: "hidden" },
  flowRow: { flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[3], paddingHorizontal: space[4] },
  flowCopy: { flex: 1, minWidth: 0, gap: space[1.5] },
  flowCost: { alignItems: "flex-end" },
});

type Styles = ComponentProps<typeof Button>["styles"];

export function FlowScreen({ theme, hostId, compact }: { theme: Theme; hostId: string; compact: boolean }) {
  const styles = useMonidStyles(theme);
  const cache = useQueryClient();
  const paseo = usePaseo();
  const [prompt, setPrompt] = useState("");
  const [provider, setProvider] = useState<string>();
  const [selectedModel, setSelectedModel] = useState<string>();
  const [modelSearch, setModelSearch] = useState("");
  const [choosingModel, setChoosingModel] = useState(false);
  const [flowId, setFlowId] = useState<string>();
  const [jobId, setJobId] = useState<string>();
  const [hideIdentifiers, setHideIdentifiers] = useState(false);
  const providersRpc = useRpc(flowProvidersRpc);
  const listRpc = useRpc(flowListRpc);
  const planRpc = useRpc(flowPlanRpc);
  const planningRpc = useRpc(flowPlanningRpc);
  const historyKey = [...listKey, hostId] as const;
  const providers = useQuery({ ...queryOptions, queryKey: ["monid", "flow", hostId, "providers"], queryFn: () => providersRpc({}), staleTime: 30_000 });
  const history = useQuery({ ...queryOptions, queryKey: historyKey, queryFn: () => listRpc({}), enabled: !flowId && !jobId });
  const planning = useQuery({
    ...queryOptions, queryKey: ["monid", "flow", hostId, "plan", jobId],
    queryFn: () => planningRpc({ id: jobId! }), enabled: !!jobId,
    refetchInterval: ({ state }) => state.data?.state === "planning" ? 1_000 : false,
  });
  const plan = useMutation({ ...queryOptions, mutationFn: planRpc, onSuccess: ({ id }) => setJobId(id) });
  const chosenProvider = providers.data?.find((entry) => entry.id === provider)?.id ?? providers.data?.[0]?.id;
  const models = useQuery({
    ...queryOptions, queryKey: ["monid", "flow", hostId, "models", chosenProvider],
    enabled: !!chosenProvider, staleTime: 30_000,
    queryFn: async () => {
      const { models, error } = await paseo.providers.listModels(chosenProvider!);
      if (error) throw new Error(error);
      return models?.filter((model) => model.isSelectable !== false) ?? [];
    },
  });
  const model = selectedModel === undefined
    ? models.data?.find((entry) => entry.isDefault) ?? (models.data?.length === 1 ? models.data[0] : undefined)
    : models.data?.find((entry) => entry.id === selectedModel);
  const showModels = !!models.data?.length && (choosingModel || !model);
  const pending = plan.isPending || (!!jobId && (!planning.data || planning.data.state === "planning"));
  const openId = flowId ?? (planning.data?.state === "ready" ? planning.data.flowId : undefined);

  function reset() {
    setFlowId(undefined);
    setJobId(undefined);
    plan.reset();
    void cache.invalidateQueries({ queryKey: historyKey });
  }

  if (openId) return (
    <ScreenBody styles={styles} compact={compact}>
      <View style={layout.back}>
        <Button styles={styles} ghost small icon="ArrowLeft" label="Back to Flows" onPress={reset} />
      </View>
      <Board key={openId} id={openId} hostId={hostId} styles={styles} theme={theme} compact={compact}
        hideIdentifiers={hideIdentifiers} onTogglePrivacy={() => setHideIdentifiers(!hideIdentifiers)}
        onReplan={(task) => { setPrompt(task); reset(); }} />
    </ScreenBody>
  );

  return (
    <ScreenBody styles={styles} compact={compact}>
      <View style={layout.intro}>
        <Text accessibilityRole="header" style={styles.title}>Flow</Text>
        <Text style={styles.secondaryText}>Plan a workflow, review the exact calls and their estimated cost, then approve when you’re ready.</Text>
      </View>
      <View style={styles.card}>
        <TextInput
          accessibilityLabel="Flow task" placeholder="What should this Flow do?" placeholderTextColor={theme.colors.foregroundMuted}
          multiline value={prompt} onChangeText={setPrompt} maxLength={3000} editable={!pending} style={[styles.input, layout.editor]}
        />
        <View style={layout.field}>
          <Text accessibilityRole="header" style={styles.label}>Planning agent</Text>
          {providers.isPending && <AgentsSkeleton styles={styles} />}
          {providers.isError && <ErrorText styles={styles}>{`Could not load agents: ${errorMessage(providers.error)}`}</ErrorText>}
          {providers.isError && <Button styles={styles} small label="Refresh agents" onPress={() => { void providers.refetch(); }} />}
          {providers.data?.length === 0 && <Text style={styles.muted}>Enable Oh My Pi, Claude or OpenCode in Paseo to plan Flows. Find a tool works without an agent.</Text>}
          {!!providers.data?.length && <View style={styles.row}>
            {providers.data.map(({ id, label }) => (
              <InlineControl key={id} styles={styles} label={label} selected={id === chosenProvider}
                leading={<ProviderIcon provider={id} size={14} color={id === chosenProvider ? theme.colors.foreground : theme.colors.foregroundMuted} />}
                accessibilityLabel={`${label}${id === chosenProvider ? ", selected" : ""}`} onPress={() => {
                  if (pending || id === chosenProvider) return;
                  setProvider(id);
                  setSelectedModel(undefined);
                  setChoosingModel(false);
                  setModelSearch("");
                }} />
            ))}
          </View>}
        </View>
        {!!chosenProvider && <View style={layout.field}>
          <Text accessibilityRole="header" style={styles.label}>Planning model</Text>
          {models.isPending && <ModelSkeleton styles={styles} />}
          {models.isError && <ErrorText styles={styles}>{`Could not load models: ${errorMessage(models.error)}`}</ErrorText>}
          {models.isError && <Button styles={styles} small label="Refresh models" onPress={() => { void models.refetch(); }} />}
          {models.data?.length === 0 && <Text style={styles.muted}>This agent has no selectable models.</Text>}
          {!!models.data?.length && (
            <ModelPicker styles={styles} theme={theme} agent={chosenProvider} models={models.data} selected={model} open={showModels} disabled={pending}
              search={modelSearch} onSearch={setModelSearch} onToggle={() => { setChoosingModel(!choosingModel); setModelSearch(""); }}
              onSelect={(id) => { setSelectedModel(id); setChoosingModel(false); setModelSearch(""); }} />
          )}
        </View>}
        {plan.isError && <ErrorText styles={styles}>{errorMessage(plan.error)}</ErrorText>}
        {planning.isError && <ErrorText styles={styles}>{errorMessage(planning.error)}</ErrorText>}
        {planning.isError && <Button styles={styles} small label="Refresh planning status" onPress={() => { void planning.refetch(); }} />}
        {planning.data?.state === "failed" && <ErrorText styles={styles}>{planning.data.error}</ErrorText>}
        <View style={[styles.rule, layout.spaced]}>
          <Text style={[styles.muted, layout.footerNote]}>Planning runs the selected agent with every tool turned off, so it can only read the Monid catalog results the plugin gives it. Model usage may apply.</Text>
          <Button styles={styles} primary label={pending ? "Planning…" : "Plan Flow"} disabled={!prompt.trim() || !chosenProvider || !model || pending || models.isError}
            onPress={() => { if (chosenProvider && model && !pending) plan.mutate({ prompt: prompt.trim(), provider: chosenProvider, model: model.id }); }} />
        </View>
      </View>
      <View style={layout.section}>
        <View style={layout.spaced}>
          <Text accessibilityRole="header" style={styles.heading}>Saved Flows</Text>
          {!!history.data?.length && <Text style={styles.muted}>{history.data.length} {history.data.length === 1 ? "plan" : "plans"}</Text>}
        </View>
        {history.isError && <ErrorText styles={styles}>{errorMessage(history.error)}</ErrorText>}
        {history.isError && <Button styles={styles} small label="Refresh saved Flows" onPress={() => { void history.refetch(); }} />}
        {history.isPending && <SavedFlowsSkeleton styles={styles} />}
        {history.data?.length === 0 && <Text style={styles.muted}>Plans appear here after the planning agent finishes.</Text>}
        {!!history.data?.length && (
          <View style={[styles.card, layout.rows]}>
            {history.data.map((flow, index) => (
              <Pressable key={flow.id} accessibilityRole="button"
                accessibilityLabel={`Open ${flow.title}, ${boardLabels[flow.state]}, ${estimateLabel(flow.estimate)} estimated`}
                onPress={() => setFlowId(flow.id)}
                style={({ pressed }) => [layout.flowRow, index > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.border }, pressed && styles.cardPressed]}>
                <View style={layout.flowCopy}>
                  <Text numberOfLines={1} style={styles.heading}>{flow.title}</Text>
                  <View style={styles.row}>
                    <StatusPill styles={styles} label={boardLabels[flow.state]} tone={boardTones[flow.state]} />
                    <Text style={styles.muted}>{savedAt(flow.createdAt)}</Text>
                  </View>
                </View>
                <View style={layout.flowCost}>
                  <Text style={[styles.price, flow.estimate.value === 0 && { color: styles.badges.success.fg }]}>{estimateLabel(flow.estimate)}</Text>
                </View>
                <Icon name="ChevronRight" size={16} color={theme.colors.foregroundMuted} />
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </ScreenBody>
  );
}

type PlanningModel = { id: string; label: string };

// Model families matched to the brand marks Paseo's ProviderIcon can draw. Order matters: the
// first family whose pattern appears in the model's ID or name wins.
const modelFamilies: [RegExp, string][] = [
  [/claude|anthropic|opus|sonnet|haiku|fable|mythos/u, "claude"],
  [/gpt|openai|codex|\bo[1-9]\b|\bo[1-9]-/u, "codex"],
  [/gemini|google/u, "gemini"],
  [/grok|xai/u, "grok"],
  [/kimi|moonshot/u, "kimi"],
  [/minimax/u, "minimax"],
  [/qwen/u, "qwen-code"],
  [/mistral|devstral|codestral/u, "mistral-vibe"],
  [/glm|zhipu|z-ai/u, "glm-acp-agent"],
];

/** The icon for a model's maker, else the agent that serves it. */
function modelIcon({ id, label }: PlanningModel, agent: string) {
  const name = `${id} ${label}`.toLowerCase();
  return modelFamilies.find(([pattern]) => pattern.test(name))?.[1] ?? agent;
}

/** A select-style trigger that opens a filterable list of models, one per row with its ID. */
function ModelPicker({ styles, theme, agent, models, selected, open, disabled, search, onSearch, onToggle, onSelect }: {
  styles: Styles; theme: Theme; agent: string; models: PlanningModel[]; selected: PlanningModel | undefined; open: boolean; disabled: boolean;
  search: string; onSearch: (text: string) => void; onToggle: () => void; onSelect: (id: string) => void;
}) {
  const { colors } = theme;
  const filter = search.trim().toLowerCase();
  const matches = filter ? models.filter((entry) => entry.label.toLowerCase().includes(filter) || entry.id.toLowerCase().includes(filter)) : models;
  return (
    <View style={styles.list}>
      {selected && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Planning model ${selected.label}. ${open ? "Close" : "Change"} model`}
          accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={onToggle}
          style={({ pressed }) => [layout.trigger, { backgroundColor: colors.surface2 }, pressed && styles.pressed, disabled && styles.disabled]}>
          <ProviderIcon provider={modelIcon(selected, agent)} size={16} color={colors.foreground} />
          <View style={layout.triggerText}>
            <Text numberOfLines={1} style={styles.text}>{selected.label || selected.id}</Text>
          </View>
          {selected.label && selected.label !== selected.id && <Text numberOfLines={1} style={styles.muted}>{selected.id}</Text>}
          <Icon name={open ? "ChevronUp" : "ChevronDown"} size={16} color={colors.foregroundMuted} />
        </Pressable>
      )}
      {open && (
        <View style={[layout.picker, { borderColor: colors.border, backgroundColor: colors.surface0 }]}>
          <View style={[layout.pickerSearch, { borderBottomColor: colors.border }]}>
            <TextInput accessibilityLabel="Filter planning models" placeholder={`Filter ${models.length} models by name or ID`}
              placeholderTextColor={colors.foregroundMuted} style={styles.input} value={search} onChangeText={onSearch}
              editable={!disabled} autoFocus={!!selected} autoCapitalize="none" autoCorrect={false} />
          </View>
          <ScrollView style={layout.pickerList} contentContainerStyle={layout.pickerListContent} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {matches.map((entry) => {
              const current = entry.id === selected?.id;
              return (
                <Pressable key={entry.id} accessibilityRole="radio" accessibilityLabel={`${entry.label} (${entry.id})`}
                  accessibilityState={{ checked: current, disabled }} disabled={disabled} onPress={() => onSelect(entry.id)}
                  style={({ pressed }) => [layout.option, (current || pressed) && { backgroundColor: colors.surface2 }]}>
                  <View style={layout.optionIcon}>
                    <ProviderIcon provider={modelIcon(entry, agent)} size={16} color={current ? colors.foreground : colors.foregroundMuted} />
                  </View>
                  <View style={layout.optionText}>
                    <Text numberOfLines={1} style={styles.text}>{entry.label || entry.id}</Text>
                    {entry.label && entry.label !== entry.id && <Text numberOfLines={1} style={styles.muted}>{entry.id}</Text>}
                  </View>
                  {current && <View style={layout.optionIcon}><Icon name="Check" size={16} color={styles.tones.active} /></View>}
                </Pressable>
              );
            })}
            {matches.length === 0 && <Text style={[styles.muted, layout.empty]}>No models match “{search.trim()}”</Text>}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

// Placeholders for each loading region, drawn in the shapes of the content that replaces them.

function AgentsSkeleton({ styles }: { styles: Styles }) {
  const pulse = useSkeletonPulse();
  const height = styles.controlFramed.minHeight as number;
  return (
    <SkeletonGroup label="Looking for available agents" style={styles.row}>
      {[96, 80, 104].map((width) => <Bone key={width} styles={styles} pulse={pulse} width={width} height={height} line={height} radius={999} />)}
    </SkeletonGroup>
  );
}

function ModelSkeleton({ styles }: { styles: Styles }) {
  const pulse = useSkeletonPulse();
  return (
    <SkeletonGroup label="Loading models">
      <Bone styles={styles} pulse={pulse} height={32} line={32} radius={8} />
    </SkeletonGroup>
  );
}

function SavedFlowsSkeleton({ styles }: { styles: Styles }) {
  const pulse = useSkeletonPulse();
  return (
    <SkeletonGroup label="Loading saved Flows" style={[styles.card, layout.rows]}>
      {[0, 1, 2].map((index) => (
        <View key={index} style={[layout.flowRow, index > 0 && { borderTopWidth: 1, borderTopColor: styles.skeleton }]}>
          <View style={layout.flowCopy}>
            <Bone styles={styles} pulse={pulse} width="55%" />
            <View style={styles.row}>
              <Bone styles={styles} pulse={pulse} width={88} height={20} line={22} radius={999} />
              <Bone styles={styles} pulse={pulse} width={72} height={10} line={18} />
            </View>
          </View>
          <View style={layout.flowCost}>
            <Bone styles={styles} pulse={pulse} width={64} height={14} line={22} />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}

function BoardSkeleton({ styles }: { styles: Styles }) {
  const pulse = useSkeletonPulse();
  return (
    <SkeletonGroup label="Loading Flow" style={styles.card}>
      <View style={layout.headingCopy}>
        <Bone styles={styles} pulse={pulse} width="60%" height={16} line={28} />
        <Bone styles={styles} pulse={pulse} width={160} height={20} line={22} radius={999} />
      </View>
      <View>
        <Bone styles={styles} pulse={pulse} />
        <Bone styles={styles} pulse={pulse} width="75%" />
      </View>
      <View style={styles.rule}>
        <Bone styles={styles} pulse={pulse} width={88} height={10} line={16} />
        <Bone styles={styles} pulse={pulse} width={96} height={18} line={28} />
      </View>
    </SkeletonGroup>
  );
}

function LinesSkeleton({ styles, label }: { styles: Styles; label: string }) {
  const pulse = useSkeletonPulse();
  return (
    <SkeletonGroup label={label}>
      {(["100%", "90%", "65%"] as const).map((width) => <Bone key={width} styles={styles} pulse={pulse} width={width} />)}
    </SkeletonGroup>
  );
}

/** The task the plan was made from, folded to two lines when long. */
function TaskText({ styles, prompt }: { styles: Styles; prompt: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = prompt.length > 160 || prompt.split("\n").length > 2;
  return (
    <View style={styles.metric}>
      <Text selectable numberOfLines={long && !expanded ? 2 : undefined} style={styles.secondaryText}>{prompt}</Text>
      {long && (
        <View style={layout.foldToggle}>
          <Button styles={styles} ghost small label={expanded ? "Less" : "More"} accessibilityLabel={expanded ? "Show less of the task" : "Show the full task"}
            onPress={() => setExpanded(!expanded)} />
        </View>
      )}
    </View>
  );
}

function Board({ id, hostId, styles, theme, compact, hideIdentifiers, onTogglePrivacy, onReplan }: {
  id: string; hostId: string; styles: Styles; theme: Theme; compact: boolean; hideIdentifiers: boolean; onTogglePrivacy: () => void;
  onReplan: (task: string) => void;
}) {
  const [resultStep, setResultStep] = useState<string>();
  const load = useRpc(flowReadRpc);
  const approve = useRpc(flowApproveRpc);
  const cache = useQueryClient();
  const key = ["monid", "flow", hostId, "board", id] as const;
  const read = useQuery({
    ...queryOptions, queryKey: key, queryFn: () => load({ id }),
    refetchInterval: ({ state }) => state.data?.state === "running" ? 1_500 : state.data?.state === "review" ? 10_000 : false,
  });
  const run = useMutation({
    ...queryOptions, mutationFn: approve,
    onMutate: () => cache.cancelQueries({ queryKey: key }),
    onSuccess: (view) => { cache.setQueryData(key, view); },
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  const board = read.data;
  if (!board) return read.isError ? (
    <View style={styles.card}>
      <ErrorText styles={styles}>{errorMessage(read.error)}</ErrorText>
      <Button styles={styles} small label="Refresh" accessibilityLabel="Refresh Flow" onPress={() => { void read.refetch(); }} />
    </View>
  ) : <BoardSkeleton styles={styles} />;
  const stages = groupStages(board);
  const finished = board.steps.filter((step) => step.state === "completed").length;
  return (
    <>
      <View style={styles.card}>
        <View style={layout.headingRow}>
          <View style={layout.headingCopy}>
            <Text accessibilityRole="header" style={styles.title}>{board.title}</Text>
            <View style={styles.row}>
              <StatusPill styles={styles} label={boardLabels[board.state]} tone={boardTones[board.state]} />
              <Text accessibilityLiveRegion="polite" style={styles.muted}>{finished}/{board.steps.length} done</Text>
              {!hideIdentifiers && <Text numberOfLines={1} style={styles.muted}>· {board.workspace}</Text>}
            </View>
          </View>
          <PrivacyControl styles={styles} hidden={hideIdentifiers} onToggle={onTogglePrivacy} />
        </View>
        {board.state === "expired" && (
          <Notice styles={styles} tone="warning" title="Estimate expired"
            actions={<Button styles={styles} small icon="RotateCcw" label="Plan again" onPress={() => onReplan(board.prompt)} />}>
            Plan again for a fresh price.
          </Notice>
        )}
        <TaskText styles={styles} prompt={board.prompt} />
        <View style={[styles.rule, layout.spaced]}>
          <View style={styles.metric}>
            <Text style={styles.label}>Estimated total</Text>
            <Text style={[styles.amount, board.estimate.value === 0 && { color: styles.badges.success.fg }]}>{estimateLabel(board.estimate)}</Text>
            {board.state === "review" && <Text style={styles.muted}>Not a spending cap</Text>}
          </View>
          {board.state === "review" && <Button styles={styles} primary label={run.isPending ? "Approving…" : `Run all ${board.steps.length}`}
            disabled={run.isPending || read.isError} onPress={() => { if (!run.isPending) run.mutate({ id }); }} />}
        </View>
        {board.error && <ErrorText styles={styles}>{board.error}</ErrorText>}
        {run.isError && <ErrorText styles={styles}>{errorMessage(run.error)}</ErrorText>}
        {read.isError && <ErrorText styles={styles}>{errorMessage(read.error)}</ErrorText>}
        {read.isError && <Button styles={styles} small label="Refresh" accessibilityLabel="Refresh Flow" onPress={() => { void read.refetch(); }} />}
      </View>
      {stages.map((steps, index) => {
        const shown = steps.find((step) => step.id === resultStep);
        return (
          <View key={index} style={layout.stage}>
            <View style={styles.row}>
              <View style={[layout.stageIcon, { backgroundColor: styles.brand.soft }]}>
                <Icon name={index === 0 ? "Play" : "GitBranch"} size={14} color={styles.tones.active} />
              </View>
              <Text accessibilityRole="header" style={styles.heading}>Stage {index + 1}</Text>
              <Text style={[styles.muted, layout.inlineMeta]}>{index > 0 ? `After stage ${index}` : steps.length > 1 ? "Runs in parallel" : "Runs first"}</Text>
            </View>
            <View style={compact ? styles.list : layout.columns}>
              {steps.map((step) => (
                <StepCard key={step.id} board={board} step={step} styles={styles} compact={compact}
                  hideIdentifiers={hideIdentifiers} showingResult={shown === step}
                  onToggleResult={() => setResultStep(shown === step ? undefined : step.id)} />
              ))}
            </View>
            {shown && <StepResult key={shown.id} boardId={id} step={shown} hostId={hostId} styles={styles} hideIdentifiers={hideIdentifiers}
              onClose={() => setResultStep(undefined)} />}
          </View>
        );
      })}
    </>
  );
}

function groupStages(board: FlowBoard) {
  const stageByStep = new Map<string, number>();
  const stages: BoardStep[][] = [];
  for (const step of board.steps) {
    let stage = 0;
    for (const link of step.bindings) stage = Math.max(stage, (stageByStep.get(link.fromStep) ?? 0) + 1);
    stageByStep.set(step.id, stage);
    (stages[stage] ??= []).push(step);
  }
  return stages;
}

function StepCard({ board, step, styles, compact, hideIdentifiers, showingResult, onToggleResult }: {
  board: FlowBoard; step: BoardStep; styles: Styles; compact: boolean; hideIdentifiers: boolean; showingResult: boolean; onToggleResult: () => void;
}) {
  const [showInput, setShowInput] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const receipt = step.receipt;
  return (
    <View style={[styles.card, !compact && layout.column]}>
      <View style={styles.metric}>
        <View style={layout.stepHead}>
          <Text accessibilityRole="header" numberOfLines={2} style={[styles.heading, layout.stepTitle]}>{step.title}</Text>
          <Text style={[styles.price, step.estimate.value === 0 && { color: styles.badges.success.fg }]}>{estimateLabel(step.estimate)}</Text>
        </View>
        <View style={layout.stepMeta}>
          <StatusPill styles={styles} label={stepLabels[step.state]} tone={stepTones[step.state]} />
          <Text selectable numberOfLines={1} style={[styles.muted, layout.stepTitle]}>{step.provider} · {step.endpoint}</Text>
          {receipt?.charge && <Text style={styles.muted}>Charged {formatMoney(receipt.charge)}</Text>}
        </View>
      </View>
      <View style={[styles.rule, layout.stepBody]}>
        {showInput ? <JsonBlock styles={styles} label="Input JSON" value={step.input} /> : <InputSummary board={board} step={step} styles={styles} />}
        {step.error && <ErrorText styles={styles}>{step.error}</ErrorText>}
        {showReceipt && receipt && <View style={[styles.metric, styles.rule]}>
          <Text style={styles.muted}>Status {receipt.status}{receipt.httpStatus !== undefined ? ` · HTTP ${receipt.httpStatus}` : ""}</Text>
          <Text selectable={!hideIdentifiers} style={styles.muted}>Run {hideIdentifiers ? "ID hidden" : receipt.runId}</Text>
        </View>}
      </View>
      <View style={[styles.row, styles.rule]}>
        <InlineControl styles={styles} label="JSON" icon="Code" selected={showInput} expanded={showInput}
          accessibilityLabel={`${showInput ? "Hide" : "Show"} input JSON for ${step.title}`} onPress={() => setShowInput(!showInput)} />
        {receipt && <InlineControl styles={styles} label="Receipt" icon="Receipt" selected={showReceipt} expanded={showReceipt}
          accessibilityLabel={`${showReceipt ? "Hide" : "Show"} receipt for ${step.title}`} onPress={() => setShowReceipt(!showReceipt)} />}
        {!!receipt && (receipt.hasResult || step.state !== "completed") && (
          <InlineControl styles={styles} label="Result" icon="List" selected={showingResult} expanded={showingResult}
            accessibilityLabel={`${showingResult ? "Hide" : "Show"} result for ${step.title}`} onPress={onToggleResult} />
        )}
      </View>
    </View>
  );
}

/** Inputs as name/value rows: values passed from an earlier step first, then up to three fixed values. */
function InputSummary({ board, step, styles }: { board: FlowBoard; step: BoardStep; styles: Styles }) {
  const fixed = Object.values(step.input).flatMap((values) => Object.entries(values ?? {}));
  if (!fixed.length && !step.bindings.length) return <Text style={styles.muted}>No inputs</Text>;
  return (
    <View style={styles.list}>
      {step.bindings.map((link) => (
        <View key={`${link.toPart}.${link.toField}`} style={layout.inputRow}>
          <Text numberOfLines={1} style={[styles.muted, layout.inputKey]}>{link.toField}</Text>
          <View style={layout.inputLinked}>
            <Icon name="Link" size={12} color={styles.tones.active} />
            <Text numberOfLines={1} style={[styles.text, layout.stepTitle, { color: styles.tones.active }]}>
              {board.steps.find(({ id }) => id === link.fromStep)?.title ?? link.fromStep}
            </Text>
          </View>
        </View>
      ))}
      {fixed.slice(0, 3).map(([name, value], index) => (
        <View key={`${name}-${index}`} style={layout.inputRow}>
          <Text numberOfLines={1} style={[styles.muted, layout.inputKey]}>{name}</Text>
          <Text numberOfLines={1} style={[styles.text, layout.stepTitle]}>{typeof value === "string" ? value : JSON.stringify(value)}</Text>
        </View>
      ))}
      {fixed.length > 3 && <Text style={styles.muted}>+{fixed.length - 3} more in JSON</Text>}
    </View>
  );
}

function StepResult({ boardId, step, hostId, styles, hideIdentifiers, onClose }: {
  boardId: string; step: BoardStep; hostId: string; styles: Styles; hideIdentifiers: boolean; onClose: () => void;
}) {
  const load = useRpc(flowResultRpc);
  const result = useQuery({
    ...queryOptions, queryKey: ["monid", "flow", hostId, "receipt", boardId, step.id, step.receipt?.status],
    queryFn: () => load({ id: boardId, stepId: step.id }),
  });
  return (
    <View style={styles.card}>
      <View style={layout.stepHead}>
        <View style={[styles.metric, layout.stepTitle]}>
          <Text style={styles.label}>Result</Text>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.heading}>{step.title}</Text>
        </View>
        <Button styles={styles} ghost small icon="X" label="Close" accessibilityLabel={`Close result for ${step.title}`} onPress={onClose} />
      </View>
      {result.isPending && <LinesSkeleton styles={styles} label="Loading result" />}
      {result.isError && <ErrorText styles={styles}>{errorMessage(result.error)}</ErrorText>}
      {result.data?.result !== undefined && <ResultCards key={String(hideIdentifiers)} styles={styles} value={result.data.result} requireReveal={hideIdentifiers} />}
      {result.data && result.data.result === undefined && <Text style={styles.muted}>Monid did not report output for this run.</Text>}
      {(result.isError || result.data && result.data.result === undefined) && <Button styles={styles} small label="Refresh result" onPress={() => { void result.refetch(); }} />}
    </View>
  );
}
