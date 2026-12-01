export async function findMargenAccount(db, sitesUserId) {
  return db.prepare('SELECT id FROM margen_accounts WHERE sites_user_id = ?')
    .bind(sitesUserId).first()
}

const trialReturn = '/#miniprueba'
const accountPath = '/cuenta'
const accountHtmlHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
}

function accountPage(template, state, fromTrial) {
  const accountReturn = fromTrial ? '/cuenta?desde=miniprueba' : accountPath
  const destination = fromTrial ? trialReturn : '/app'
  const destinationLabel = fromTrial ? 'Volver a la miniprueba' : 'Entrar en MARGEN Studio'
  const screens = {
    signIn: {
      title: 'Inicia sesión',
      description: 'En esta beta, tu sesión de ChatGPT te identifica para acceder a tu cuenta de MARGEN.',
      actions: '<a class="primary" target="_top" href="/signin-with-chatgpt?return_to='
        + encodeURIComponent(accountReturn) + '">Continuar con ChatGPT</a>',
    },
    register: {
      title: 'Crea tu cuenta de MARGEN',
      description: 'Vincula tu sesión de ChatGPT a un perfil de MARGEN. Podrás acceder al mismo perfil desde otro dispositivo con esa cuenta de ChatGPT.',
      actions: '<form method="post" action="' + accountReturn + '"><button class="primary">Crear mi cuenta</button></form>',
    },
    ready: {
      title: 'Tu cuenta de MARGEN está activa',
      description: 'Tu perfil está vinculado a esta sesión. Los presupuestos y clientes que ya guardaste siguen en el navegador en el que los creaste.',
      actions: '<a class="primary" href="' + destination + '">' + destinationLabel
        + '</a><a href="/suscripciones">Simular un plan</a>',
    },
    unavailable: {
      title: 'No se pudo abrir tu cuenta',
      description: 'Vuelve a intentarlo en unos instantes.',
      actions: '<a class="primary" href="' + accountReturn + '">Volver a intentar</a>',
    },
  }
  return template.replace(/{{(title|description|actions)}}/g, (_, field) => screens[state][field])
}

export async function handleMargenAccount(request, env, template) {
  const url = new URL(request.url)
  const fromTrial = url.searchParams.get('desde') === 'miniprueba'
  const sitesUserId = request.headers.get('oai-authenticated-user-id')
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD, POST' } })
  }

  const render = (state, status = 200) => new Response(
    request.method === 'HEAD' ? null : accountPage(template, state, fromTrial),
    { status, headers: accountHtmlHeaders },
  )

  if (!sitesUserId) return render('signIn', request.method === 'POST' ? 401 : 200)

  try {
    if (request.method === 'POST') {
      if (request.headers.get('Origin') !== url.origin) {
        return new Response('Origen no permitido.', { status: 403, headers: accountHtmlHeaders })
      }
      await env.DB.prepare(
        'INSERT INTO margen_accounts (id, sites_user_id, created_at) VALUES (?, ?, ?) ' +
        'ON CONFLICT(sites_user_id) DO NOTHING',
      ).bind(crypto.randomUUID(), sitesUserId, Date.now()).run()
      return new Response(null, {
        status: 303,
        headers: { Location: fromTrial ? trialReturn : accountPath, 'Cache-Control': 'no-store' },
      })
    }

    return render(await findMargenAccount(env.DB, sitesUserId) ? 'ready' : 'register')
  } catch {
    return render('unavailable', 503)
  }
}
