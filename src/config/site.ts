export const siteConfig = {
  instagram: {
    url: 'https://www.instagram.com/algorion.26/',
    handle: '@algorion.26',
  },
  video: {
    title: 'Internet Technology',
    meta: 'Kelompok 4 · Hakrab26',
    fileId: '1tsmIYCfmhMDtBHFIh5StinI1ckD5SrDN',
  },
} as const

export const videoEmbedUrl = `https://drive.google.com/file/d/${siteConfig.video.fileId}/preview`
export const videoWatchUrl = `https://drive.google.com/file/d/${siteConfig.video.fileId}/view`
export const instagramUrl = siteConfig.instagram.url

export const jargonLine = 'THINK SMART, ACT TOGETHER, CREATE SOLUTIONS'
export const jargonParts = ['THINK SMART,', 'ACT TOGETHER,', 'CREATE SOLUTIONS'] as const
export const keywords = ['LOGIC', 'UNITY', 'SOLUTION'] as const

/** Perkiraan durasi sebelum metadata audio selesai dimuat (detik). */
export const audioDurationFallback = 142
