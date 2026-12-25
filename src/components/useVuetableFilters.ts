import { computed, nextTick, ref, shallowRef, watch } from "vue-demi";
import type { VuetableColumnFilters, VuetableFilterChangeMeta, VuetableFilterError, VuetableFilterValue } from "./VuetablePublicTypes";
import { equalColumnFilters, filterError, filterRecord, normalizeColumnFilters } from "./vuetableFilters";
import type { NormalizedColumnFilter } from "./vuetableFilters";

export function useVuetableFilters (options: {
  columnFilters(): unknown;
  initialColumnFilters(): unknown;
  fields(): readonly NormalizedColumnFilter[];
  incompatibleFields(): readonly string[];
  configurationReady(): boolean;
  unavailableReason(): string | null;
  onProposal(next: VuetableColumnFilters, meta: VuetableFilterChangeMeta): void;
  onAccepted(next: VuetableColumnFilters, previous: VuetableColumnFilters): void;
  onError(error: VuetableFilterError, source?: "state"): void;
}) {
  const acceptedFilters = shallowRef<VuetableColumnFilters>(normalizeColumnFilters({}));
  const stateError = shallowRef<VuetableFilterError | null>(null);
  const operationError = shallowRef<VuetableFilterError | null>(null);
  const effectiveFilters = computed(() => {
    const accepted = acceptedFilters.value;
    if (!Object.keys(accepted).length) return accepted;
    const names = new Set(options.fields().map(field => field.name));
    return normalizeColumnFilters(filterRecord(Object.keys(accepted).filter(name => names.has(name)).map(name => [name, accepted[name]])));
  });
  const incompatibleTargets = computed(() => {
    const names = Object.keys(acceptedFilters.value);
    if (!names.length) return "";
    const incompatible = options.incompatibleFields();
    const targets = names.filter(name => incompatible.includes(name));
    return targets.length ? JSON.stringify(targets) : "";
  });
  const incompatibleError = computed(() => incompatibleTargets.value ? describeIncompatible(incompatibleTargets.value) : null);
  const error = computed(() => stateError.value || incompatibleError.value || operationError.value);
  const checkedFilters = shallowRef<VuetableColumnFilters | null>(null);
  const awaitingFields = computed(() => checkedFilters.value !== acceptedFilters.value &&
    Object.keys(acceptedFilters.value).some(name => !Object.prototype.hasOwnProperty.call(effectiveFilters.value, name)));
  let configurationProposal = "";
  let reportedTargets = "";
  let proposal: VuetableColumnFilters | null = null;

  function describeIncompatible (targets: string): VuetableFilterError {
    return Object.freeze({
      code: "invalid-field-filter", message: "Column filters target fields with incompatible filter metadata.",
      keys: Object.freeze(JSON.parse(targets) as string[])
    });
  }

  function reportError (value: VuetableFilterError) {
    operationError.value = value;
    options.onError(value);
  }

  function accept (input: unknown) {
    let next: VuetableColumnFilters;
    try {
      next = normalizeColumnFilters(input);
    } catch (failure) {
      const invalid = filterError(failure, "invalid-state", "Column filters could not be accepted.");
      stateError.value = invalid;
      options.onError(invalid, "state");
      return;
    }
    const recovering = stateError.value !== null;
    stateError.value = null;
    if (equalColumnFilters(acceptedFilters.value, next)) {
      if (recovering) options.onAccepted(next, next);
      return;
    }
    const blocked = incompatibleTargets.value !== "";
    const previous = effectiveFilters.value;
    acceptedFilters.value = next;
    if (blocked && !incompatibleTargets.value && equalColumnFilters(previous, effectiveFilters.value)) {
      options.onAccepted(effectiveFilters.value, previous);
    }
  }

  const initial = options.columnFilters() === undefined ? options.initialColumnFilters() : options.columnFilters();
  accept(initial === undefined ? {} : initial);
  watch(options.columnFilters, input => {
    proposal = null;
    if (input !== undefined) accept(input);
  }, { deep: true, flush: "sync" });

  const currentEffective = shallowRef(effectiveFilters.value);
  watch(effectiveFilters, next => {
    const previous = currentEffective.value;
    if (equalColumnFilters(previous, next)) return;
    currentEffective.value = next;
    operationError.value = null;
    options.onAccepted(next, previous);
  }, { flush: "sync" });
  const currentTargets = ref(incompatibleTargets.value);
  watch(incompatibleTargets, targets => { currentTargets.value = targets; }, { flush: "sync" });

  function propose (next: VuetableColumnFilters, reason: VuetableFilterChangeMeta["reason"], field: string | null): boolean {
    const current = reason === "configuration" ? acceptedFilters.value : proposal || acceptedFilters.value;
    if (equalColumnFilters(current, next) && (proposal || !stateError.value)) return false;
    const previous = normalizeColumnFilters(acceptedFilters.value);
    const proposed = normalizeColumnFilters(next);
    proposal = proposed;
    try {
      options.onProposal(proposed, Object.freeze({ reason, field, previous }));
      if (proposal === proposed && options.columnFilters() === undefined) {
        proposal = null;
        accept(proposed);
      }
    } finally {
      if (proposal === proposed) nextTick(() => { if (proposal === proposed) proposal = null; });
    }
    return true;
  }

  function reconcile () {
    const current = acceptedFilters.value;
    if (!Object.keys(current).length) {
      configurationProposal = "";
      reportedTargets = "";
      return;
    }
    if (!options.configurationReady() || stateError.value) return;
    const targets = currentTargets.value;
    if (targets !== reportedTargets) {
      reportedTargets = targets;
      if (targets) options.onError(describeIncompatible(targets), "state");
    }
    if (targets) return;
    const next = currentEffective.value;
    checkedFilters.value = current;
    if (equalColumnFilters(current, next)) {
      configurationProposal = "";
      return;
    }
    const signature = JSON.stringify(Object.keys(current).sort().map(name => [name, current[name]])) + ":" + JSON.stringify(Object.keys(next).sort());
    if (configurationProposal === signature) return;
    configurationProposal = signature;
    const unknown = Object.keys(current).filter(name => !Object.prototype.hasOwnProperty.call(next, name));
    options.onError(Object.freeze({ code: "invalid-field-filter", message: "Column filters reference unavailable fields.", keys: Object.freeze(unknown) }));
    propose(next, "configuration", null);
  }

  function setColumnFilter (field: string, values: readonly VuetableFilterValue[]): boolean {
    if (options.unavailableReason() || incompatibleTargets.value || !options.fields().some(item => item.name === field)) return false;
    const current = proposal || acceptedFilters.value;
    let next: VuetableColumnFilters;
    try {
      next = normalizeColumnFilters(filterRecord([...Object.keys(current).filter(name => name !== field).map(name => [name, current[name]] as const), [field, values]]));
    } catch (failure) {
      reportError(filterError(failure, "invalid-state", "Column filters could not be accepted."));
      return false;
    }
    return propose(next, "set", field);
  }

  function clearColumnFilters (field?: string): boolean {
    const current = proposal || acceptedFilters.value;
    const next = normalizeColumnFilters(filterRecord(Object.keys(current).filter(name => field !== undefined && name !== field).map(name => [name, current[name]])));
    return propose(next, field === undefined ? "clear-all" : "clear", field ?? null);
  }

  return {
    acceptedFilters: computed(() => acceptedFilters.value), effectiveFilters, awaitingFields, error,
    valid: computed(() => stateError.value === null && !incompatibleTargets.value), setColumnFilter, clearColumnFilters, reconcile, reportError,
    clearError: () => { operationError.value = null; }
  };
}
