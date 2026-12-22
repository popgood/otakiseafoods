import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: 'if5bi3k8',
    dataset: 'production',
  },
  studioHost: 'otakiseafoods',
  deployment: {
    appId: 'syfz3njzwbfa8hlpjabxd4vs',
    autoUpdates: true,
  },
})
