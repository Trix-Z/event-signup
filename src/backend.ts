import { createClient } from '@aws-amplifygen3/backend-client-js'

let client: ReturnType<typeof createClient<any>> | undefined

/** One client per page; it handles sign-in and sends the user's token on each data call. */
export function backend() {
  if (!client) {
    client = createClient(
      import.meta.env.AMPLIFY_BACKEND_URL,
      import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    )
  }
  return client
}
