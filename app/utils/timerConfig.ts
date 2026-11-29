/**
 * 璁℃椂鍣ㄥ叡浜厤缃被鍨嬶紙Phase 5 绫诲瀷缁熶竴锛? *
 * 涓庤鏃堕厤缃〉闈?/ TimerPreviewCard 鐨?fullConfig 缁撴瀯淇濇寔涓€鑷淬€? * 宸茬煡瀛楁浣跨敤鏄庣‘绫诲瀷锛涚储寮曠鍚嶄繚鐣欏巻鍙茶嚜瀹氫箟瀛楁鐨勫吋瀹圭┖闂淬€? */

export interface TimerStageConfig {
  id: string | number
  name: string
  duration: number
  type: string
  description?: string
  order?: number
  orderIndex?: number
  positiveDuration?: number
  negativeDuration?: number
  allowedRoles?: string[]
  speaker?: string
  speakerMode?: number
  questioner?: string
  questionerMode?: number
  responder?: string
  responders?: string[]
  respondersMode?: number
  firstSpeaker?: string
  questionDuration?: number
  answerDuration?: number
  protectionTime?: number
  enabled?: boolean
  pptImage?: string
  positiveSpeakers?: string[]
  negativeSpeakers?: string[]
  speakers?: string[]
  [key: string]: unknown
}

export interface TimerUiConfig {
  bannerVisible: boolean
  eventNameVisible: boolean
  bannerPos: number
  bannerHeight: number
  bannerColorPos: string
  bannerColorNeg: string
  bannerFontColorPos: string
  bannerFontColorNeg: string
  bannerFontFamily: string
  bannerFontSize: number
  positiveLabel: string
  negativeLabel: string
  backgroundType: 'default' | 'solid' | 'image' | 'custom' | 'gradient'
  solidColor: string
  gradientStart: string
  gradientEnd: string
  imageFileName: string
  contentPaddingTop: number
  showTitle: boolean
  titleColor: string
  titleFontFamily: string
  titleMarginBottom: number
  fontFamily: string
  eventColor: string
  eventFontSize: number
  teamNameColor: string
  teamNameFontFamily: string
  teamNameFontSize: number
  stageTitleColor: string
  stageTitleFontFamily: string
  stageTitleFontSize: number
  stageTimerGap: number
  timerColor: string
  timerFontFamily: string
  timerFontSize: number
  labelFontSize: number
  dualTimerColorPos: string
  dualTimerColorNeg: string
  [key: string]: unknown
}

export interface TimerSkinConfig {
  backgroundType: string
  solidColor: string
  gradientStart: string
  gradientEnd: string
  imageUrl: string
  imageOpacity: number
  [key: string]: unknown
}

export interface TimerAudioConfig {
  enabled: boolean
  scheme: 'default' | 'formal'
  warningSound: string
  finalWarningSound: string
  timeUpSound: string
  [key: string]: unknown
}

export interface TimerTeamLogoConfig {
  positiveLogoUrl: string
  negativeLogoUrl: string
  showTeamLogo: boolean
  logoSize: number
  logoOffsetX: number
  logoOffsetY: number
  [key: string]: unknown
}

export interface SharedTimerConfig {
  name: string
  title: string
  positiveTopic: string
  negativeTopic: string
  teamPositiveName: string
  teamNegativeName: string
  uiConfig: TimerUiConfig
  skinConfig: TimerSkinConfig
  audioConfig: TimerAudioConfig
  teamLogoConfig: TimerTeamLogoConfig
  stages: TimerStageConfig[]
}
