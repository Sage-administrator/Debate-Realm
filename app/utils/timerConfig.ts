/**
 * 计时器共享配置类型（Phase 5 类型统一）
 *
 * 与计时配置页面 / TimerPreviewCard 的 fullConfig 结构保持一致。
 * 已知字段使用明确类型；索引签名保留历史自定义字段的兼容空间。
 */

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
  showBanner?: boolean
  showTitle: boolean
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
  // 背景类型在历史配置/接口回填中可能是任意字符串，保持宽松
  backgroundType: string
  backgroundGradient?: string
  solidColor: string
  gradientStart: string
  gradientEnd: string
  imageFileName: string
  contentPaddingTop: number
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

/** 组件入参用：所有已知字段可选（调用方可能只传部分配置） */
export type TimerUiConfigInput = Partial<TimerUiConfig>
export type TimerSkinConfigInput = Partial<TimerSkinConfig>
export type TimerAudioConfigInput = Partial<TimerAudioConfig>
export type TimerTeamLogoConfigInput = Partial<TimerTeamLogoConfig>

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
