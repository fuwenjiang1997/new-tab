export default {
  manifest_version: 3,
  version: '1.0.4',
  'name': 'New Tab',
  'description': 'Chrome New Tab',
  'action': {
    'default_popup': 'src/popup/index.html'
  },
  'chrome_url_overrides': {
    'newtab': 'src/overrides/index.html'
  },
  'icons': {
    16: 'src/assets/logo.png',
    24: 'src/assets/logo.png',
    32: 'src/assets/logo.png',
    128: 'src/assets/logo.png',
  },
  'permissions': [
    'activeTab',
    'storage',
    'tabs',
    'webRequest',
    'notifications',
    'alarms',
    'declarativeNetRequest',
    'declarativeNetRequestWithHostAccess'
  ],
  // content_security_policy: {
  //   "extension_pages": "script-src 'self'; object-src 'self'"
  // },  
  offline_enabled: true,
  host_permissions: ['<all_urls>'],
}