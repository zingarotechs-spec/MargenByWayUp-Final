const subscriptionPlans = Object.freeze({
  basic: { label: 'Sin IA', ai: false },
  ai: { label: 'Con IA', ai: true },
})

const subscriptionStates = Object.freeze({
  active: { label: 'Activa', allowsAccess: true },
  grace: { label: 'En periodo de gracia', allowsAccess: true },
  canceled: { label: 'Cancelada con tiempo restante', allowsAccess: true },
  pending: { label: 'Pago pendiente', allowsAccess: false },
  on_hold: { label: 'Suspendida por impago', allowsAccess: false },
  expired: { label: 'Vencida', allowsAccess: false },
  revoked: { label: 'Revocada', allowsAccess: false },
})

// The input represents a subscription record already verified by the server.
export function subscriptionAccess(record, now = Date.now()) {
  const hasAccess = Object.hasOwn(subscriptionPlans, record?.plan)
    && Object.hasOwn(subscriptionStates, record?.state)
    && subscriptionStates[record.state].allowsAccess
    && Number.isFinite(record.expiresAt)
    && record.expiresAt > now

  return {
    editor: hasAccess,
    ai: hasAccess && subscriptionPlans[record.plan].ai,
  }
}

function simulationOptions(entries, selected) {
  return Object.entries(entries).map(([value, item]) =>
    '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + item.label + '</option>'
  ).join('')
}

export function renderSubscriptionPreview(template, query, now = Date.now()) {
  const requestedPlan = query.get('plan')
  const requestedState = query.get('estado')
  const plan = Object.hasOwn(subscriptionPlans, requestedPlan) ? requestedPlan : 'basic'
  const state = Object.hasOwn(subscriptionStates, requestedState) ? requestedState : 'active'
  const grant = subscriptionAccess({
    plan,
    state,
    expiresAt: state === 'expired' ? now : now + 86_400_000,
  }, now)
  const values = {
    plan_options: simulationOptions(subscriptionPlans, plan),
    state_options: simulationOptions(subscriptionStates, state),
    plan_label: subscriptionPlans[plan].label,
    state_label: subscriptionStates[state].label,
    editor_access: grant.editor ? 'Disponible' : 'Sin acceso',
    ai_access: grant.ai ? 'Disponible' : 'Sin acceso',
    editor_indicator: grant.editor ? 'enabled' : 'disabled',
    ai_indicator: grant.ai ? 'enabled' : 'disabled',
  }
  return template.replace(/{{([a-z_]+)}}/g, (token, key) => values[key] ?? token)
}
