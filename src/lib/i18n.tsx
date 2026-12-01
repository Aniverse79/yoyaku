"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { Locale } from "./types";

const STORAGE_KEY = "yoyaku-locale";

export interface Dictionary {
  appName: string;
  tagline: string;
  newEventBtn: string;
  heroTitle: string;
  heroSubtitle: string;
  step1Title: string;
  eventTitleLabel: string;
  eventTitlePlaceholder: string;
  memoLabel: string;
  memoOptional: string;
  memoPlaceholder: string;
  step2Title: string;
  datesHint: string;
  datesPlaceholder: string;
  calendarHelperTitle: string;
  defaultTimeLabel: string;
  timePresets: { label: string; value: string }[];
  customTimePlaceholder: string;
  clearDates: string;
  step3Title: string;
  createEventButton: string;
  creatingEventButton: string;
  recentEventsTitle: string;
  recentEventsEmpty: string;
  clearRecent: string;
  validationTitleRequired: string;
  validationDatesRequired: string;
  validationNameRequired: string;
  genericError: string;
  // Event page
  createdBannerTitle: string;
  createdBannerDesc: string;
  copyLink: string;
  copied: string;
  editEvent: string;
  respondentsCount: (count: number) => string;
  dateProposalsHeading: string;
  clickNameHint: string;
  downloadTable: string;
  scheduleColumn: string;
  commentRow: string;
  noResponsesYet: string;
  addAttendanceLine1: string;
  addAttendanceLine2: string;
  // Attendance form
  addFormTitle: string;
  editFormTitle: (name: string) => string;
  nameLabel: string;
  namePlaceholder: string;
  availabilityLabel: string;
  setAllOk: string;
  setAllMaybe: string;
  setAllNg: string;
  statusOk: string;
  statusMaybe: string;
  statusNg: string;
  commentLabel: string;
  commentPlaceholder: string;
  submitAttendance: string;
  saveChanges: string;
  saving: string;
  cancel: string;
  deleteParticipant: string;
  deleteConfirm: (name: string) => string;
  // Event edit page
  editEventPageTitle: string;
  backToEvent: string;
  existingDatesTitle: string;
  addNewDateBtn: string;
  addDateFromCalendarHint: string;
  saveEventChanges: string;
  dateRemovalWarning: string;
  // 404 / Loading
  eventNotFoundTitle: string;
  eventNotFoundDesc: string;
  goHome: string;
  // Calendar
  weekdays: string[];
  monthFormat: (year: number, monthIndex: number) => string;
  formatCandidateDate: (
    month: number,
    day: number,
    weekdayIndex: number,
    timeSuffix: string
  ) => string;
  bestDateBadge: string;
  footerNote: string;
  // Confirmed date & calendar export
  confirmedBannerLabel: string;
  confirmedAttendeesSummary: (okCount: number, maybeCount: number) => string;
  addToGoogleCalendar: string;
  downloadIcs: string;
  confirmThisDate: string;
  confirmedBadge: string;
  unconfirmDate: string;
  confirmDateConfirmDialog: (dateLabel: string) => string;
  toastLinkCopied: string;
  toastAttendanceAdded: string;
  toastAttendanceUpdated: string;
  toastAttendanceDeleted: string;
  toastDateConfirmed: (dateLabel: string) => string;
  toastConfirmationCleared: string;
  scrollTableHint: string;
  switchRowsCols: string;
  attendeeColumn: string;
  totalRow: string;
}

const dictionaries: Record<Locale, Dictionary> = {
  ko: {
    appName: "Yoyaku",
    tagline: "간편 일정 조율",
    newEventBtn: "새 일정 만들기",
    heroTitle: "로그인 없이 10초 만에 모임 일정 정하기",
    heroSubtitle:
      "이벤트를 만들고 URL만 공유하면 멤버들이 바로 참석 여부를 입력할 수 있어요.",
    step1Title: "이벤트 이름과 메모",
    eventTitleLabel: "이벤트 이름",
    eventTitlePlaceholder: "예: 12/24 크리스마스 홈파티, 팀 회식",
    memoLabel: "메모",
    memoOptional: "(선택)",
    memoPlaceholder: "예: 장소, 예산, 준비물 등 멤버들에게 전할 내용",
    step2Title: "후보 날짜 / 시간",
    datesHint:
      "한 줄에 하나씩 후보 일정을 입력하세요. 오른쪽 달력을 클릭하면 자동으로 추가됩니다.",
    datesPlaceholder: "12/24(목) 19:00~\n12/25(금) 19:00~\n12/26(토) 18:00~",
    calendarHelperTitle: "달력에서 빠르게 추가",
    defaultTimeLabel: "기본 시간",
    timePresets: [
      { label: "19:00~", value: "19:00~" },
      { label: "12:00~", value: "12:00~" },
      { label: "20:00~", value: "20:00~" },
      { label: "시간 없음", value: "" },
    ],
    customTimePlaceholder: "직접 입력 (예: 18:30~)",
    clearDates: "전체 지우기",
    step3Title: "출결표 생성",
    createEventButton: "출결표 만들기",
    creatingEventButton: "생성 중...",
    recentEventsTitle: "최근 만든 · 방문한 일정",
    recentEventsEmpty: "최근 방문한 일정이 없습니다.",
    clearRecent: "기록 비우기",
    validationTitleRequired: "이벤트 이름을 입력해 주세요.",
    validationDatesRequired: "후보 날짜를 1개 이상 입력해 주세요.",
    validationNameRequired: "이름을 입력해 주세요.",
    genericError: "요청을 처리하는 중 오류가 발생했습니다. 다시 시도해 주세요.",
    createdBannerTitle: "일정 페이지가 생성되었습니다!",
    createdBannerDesc:
      "아래 URL을 복사해서 참여자들에게 공유해 주세요. 로그인 없이 바로 입력할 수 있습니다.",
    copyLink: "링크 복사",
    copied: "복사됨!",
    editEvent: "일정 수정",
    respondentsCount: (count) => `응답자 ${count}명`,
    dateProposalsHeading: "후보 일정",
    clickNameHint: "참석 여부를 변경하려면 자신의 이름을 클릭하세요.",
    downloadTable: "표 다운로드 (CSV)",
    scheduleColumn: "일정",
    commentRow: "코멘트",
    noResponsesYet:
      "아직 응답이 없습니다. 아래 버튼을 눌러 첫 번째로 참석 여부를 입력해 보세요!",
    addAttendanceLine1: "출결",
    addAttendanceLine2: "입력하기",
    addFormTitle: "출결 입력하기",
    editFormTitle: (name) => `${name} 님의 출결 수정`,
    nameLabel: "이름",
    namePlaceholder: "표에 표시될 이름을 입력하세요",
    availabilityLabel: "일정별 참석 여부",
    setAllOk: "모두 ✓",
    setAllMaybe: "모두 ?",
    setAllNg: "모두 ✕",
    statusOk: "가능",
    statusMaybe: "미정",
    statusNg: "불가",
    commentLabel: "코멘트",
    commentPlaceholder: "예: 24일은 30분 정도 늦을 수 있어요!",
    submitAttendance: "출결 등록하기",
    saveChanges: "수정 저장하기",
    saving: "저장 중...",
    cancel: "취소",
    deleteParticipant: "이 응답 삭제",
    deleteConfirm: (name) => `${name} 님의 응답을 정말 삭제할까요?`,
    editEventPageTitle: "이벤트 정보 및 후보 일정 수정",
    backToEvent: "일정표로 돌아가기",
    existingDatesTitle: "후보 일정 목록",
    addNewDateBtn: "후보 일정 추가",
    addDateFromCalendarHint: "달력에서 날짜를 클릭해 새 후보를 추가할 수 있어요.",
    saveEventChanges: "변경사항 저장",
    dateRemovalWarning:
      "기존 후보 일정을 삭제하면 해당 날짜에 입력된 참석 응답도 함께 삭제됩니다.",
    eventNotFoundTitle: "일정을 찾을 수 없습니다",
    eventNotFoundDesc:
      "링크가 잘못되었거나 삭제된 일정입니다. 주소를 다시 확인해 주세요.",
    goHome: "새 일정 만들러 가기",
    weekdays: ["일", "월", "화", "수", "목", "금", "토"],
    monthFormat: (year, monthIndex) => `${year}년 ${monthIndex + 1}월`,
    formatCandidateDate: (month, day, weekdayIndex, timeSuffix) => {
      const wd = ["일", "월", "화", "수", "목", "금", "토"][weekdayIndex];
      const suffix = timeSuffix.trim() ? ` ${timeSuffix.trim()}` : "";
      return `${month}/${day}(${wd})${suffix}`;
    },
    bestDateBadge: "최다 가능",
    footerNote: "회원가입 없이 누구나 쉽게 일정을 맞추는 출결표 도구",
    confirmedBannerLabel: "최종 일정 확정",
    confirmedAttendeesSummary: (okCount, maybeCount) =>
      maybeCount > 0
        ? `참석 가능 ${okCount}명 · 미정 ${maybeCount}명`
        : `참석 가능 ${okCount}명`,
    addToGoogleCalendar: "Google 캘린더에 추가",
    downloadIcs: "Apple / 캘린더 (.ics)",
    confirmThisDate: "확정",
    confirmedBadge: "확정됨",
    unconfirmDate: "확정 해제",
    confirmDateConfirmDialog: (dateLabel) =>
      `「${dateLabel}」을(를) 최종 일정으로 확정할까요?`,
    toastLinkCopied: "공유 링크가 복사되었습니다!",
    toastAttendanceAdded: "출결이 등록되었습니다!",
    toastAttendanceUpdated: "출결이 수정되었습니다!",
    toastAttendanceDeleted: "응답이 삭제되었습니다.",
    toastDateConfirmed: (dateLabel) => `「${dateLabel}」 일정이 확정되었습니다!`,
    toastConfirmationCleared: "일정 확정이 해제되었습니다.",
    scrollTableHint: "좌우로 스크롤하여 전체 응답을 확인하세요",
    switchRowsCols: "행·열 전환",
    attendeeColumn: "참석자",
    totalRow: "합계",
  },
  ja: {
    appName: "Yoyaku",
    tagline: "かんたん日程調整",
    newEventBtn: "新しくつくる",
    heroTitle: "ログイン不要・10秒で日程調整",
    heroSubtitle:
      "イベントを作ってURLを共有するだけ。メンバーはすぐに出欠を入力できます。",
    step1Title: "イベント名・メモ",
    eventTitleLabel: "イベント名",
    eventTitlePlaceholder: "例：12/24クリスマス会 ホムパ、歓送迎会",
    memoLabel: "メモ",
    memoOptional: "（任意）",
    memoPlaceholder: "例：場所や予算、持ち物などメンバーへの連絡事項",
    step2Title: "日程候補",
    datesHint:
      "1行に1つずつ候補日時を入力してください。右のカレンダーをクリックしても追加できます。",
    datesPlaceholder: "12/24(木) 19:00~\n12/25(金) 19:00~\n12/26(土) 18:00~",
    calendarHelperTitle: "カレンダーから追加",
    defaultTimeLabel: "デフォルト時刻",
    timePresets: [
      { label: "19:00~", value: "19:00~" },
      { label: "12:00~", value: "12:00~" },
      { label: "20:00~", value: "20:00~" },
      { label: "時刻なし", value: "" },
    ],
    customTimePlaceholder: "自由入力（例：18:30~）",
    clearDates: "すべてクリア",
    step3Title: "出欠表を作成",
    createEventButton: "出欠表をつくる",
    creatingEventButton: "作成中...",
    recentEventsTitle: "最近作成した・見たイベント",
    recentEventsEmpty: "最近のイベントはありません。",
    clearRecent: "履歴を消去",
    validationTitleRequired: "イベント名を入力してください。",
    validationDatesRequired: "日程候補を1つ以上入力してください。",
    validationNameRequired: "名前を入力してください。",
    genericError: "エラーが発生しました。もう一度お試しください。",
    createdBannerTitle: "イベントページが作成されました！",
    createdBannerDesc:
      "このURLをコピーしてメンバーに共有してください。ログイン不要で回答できます。",
    copyLink: "URLをコピー",
    copied: "コピーしました！",
    editEvent: "イベントを編集",
    respondentsCount: (count) => `回答者 ${count}人`,
    dateProposalsHeading: "日程候補",
    clickNameHint: "出欠を変更する場合は、ご自身の名前をクリックしてください。",
    downloadTable: "表をダウンロード (CSV)",
    scheduleColumn: "日程",
    commentRow: "コメント",
    noResponsesYet:
      "まだ回答がありません。下のボタンから最初の出欠を入力しましょう！",
    addAttendanceLine1: "出欠を",
    addAttendanceLine2: "入力する",
    addFormTitle: "出欠を入力する",
    editFormTitle: (name) => `${name} さんの出欠を編集`,
    nameLabel: "名前",
    namePlaceholder: "表示される名前を入力",
    availabilityLabel: "日程ごとの出欠",
    setAllOk: "すべて ✓",
    setAllMaybe: "すべて ?",
    setAllNg: "すべて ✕",
    statusOk: "参加可",
    statusMaybe: "未定",
    statusNg: "不可",
    commentLabel: "コメント",
    commentPlaceholder: "例：24日は少し遅れて参加します！",
    submitAttendance: "入力する",
    saveChanges: "更新する",
    saving: "保存中...",
    cancel: "キャンセル",
    deleteParticipant: "この回答を削除",
    deleteConfirm: (name) => `${name} さんの回答を削除してもよろしいですか？`,
    editEventPageTitle: "イベント内容・日程候補の編集",
    backToEvent: "出欠表に戻る",
    existingDatesTitle: "日程候補リスト",
    addNewDateBtn: "候補を追加",
    addDateFromCalendarHint: "カレンダーをクリックして候補を追加できます。",
    saveEventChanges: "変更を保存",
    dateRemovalWarning:
      "既存の日程候補を削除すると、その日程の回答データも削除されます。",
    eventNotFoundTitle: "イベントが見つかりません",
    eventNotFoundDesc:
      "URLが間違っているか、イベントが存在しません。リンクをご確認ください。",
    goHome: "新しいイベントをつくる",
    weekdays: ["日", "月", "火", "水", "木", "金", "土"],
    monthFormat: (year, monthIndex) => `${year}年 ${monthIndex + 1}月`,
    formatCandidateDate: (month, day, weekdayIndex, timeSuffix) => {
      const wd = ["日", "月", "火", "水", "木", "金", "土"][weekdayIndex];
      const suffix = timeSuffix.trim() ? ` ${timeSuffix.trim()}` : "";
      return `${month}/${day}(${wd})${suffix}`;
    },
    bestDateBadge: "最有力",
    footerNote: "登録不要でかんたんに日程を決められる出欠調整ツール",
    confirmedBannerLabel: "日程が確定しました",
    confirmedAttendeesSummary: (okCount, maybeCount) =>
      maybeCount > 0
        ? `参加可 ${okCount}人・未定 ${maybeCount}人`
        : `参加可 ${okCount}人`,
    addToGoogleCalendar: "Googleカレンダーに追加",
    downloadIcs: "iPhone / カレンダー (.ics)",
    confirmThisDate: "確定",
    confirmedBadge: "確定",
    unconfirmDate: "確定を解除",
    confirmDateConfirmDialog: (dateLabel) =>
      `「${dateLabel}」を最終日程として確定しますか？`,
    toastLinkCopied: "共有URLをコピーしました！",
    toastAttendanceAdded: "出欠を登録しました！",
    toastAttendanceUpdated: "出欠を更新しました！",
    toastAttendanceDeleted: "回答を削除しました。",
    toastDateConfirmed: (dateLabel) => `「${dateLabel}」に日程を確定しました！`,
    toastConfirmationCleared: "日程の確定を解除しました。",
    scrollTableHint: "横にスクロールして全員の回答を確認できます",
    switchRowsCols: "縦横を切り替える",
    attendeeColumn: "参加者",
    totalRow: "合計",
  },
  en: {
    appName: "Yoyaku",
    tagline: "Easy Schedule Poll",
    newEventBtn: "New Event",
    heroTitle: "Coordinate schedules in 10 seconds",
    heroSubtitle:
      "Create an event, share the link, and let everyone enter their availability — no sign-up required.",
    step1Title: "Event Name & Memo",
    eventTitleLabel: "Event Name",
    eventTitlePlaceholder: "e.g., 12/24 Christmas Party, Team Dinner",
    memoLabel: "Memo",
    memoOptional: "(optional)",
    memoPlaceholder: "e.g., Location, budget, notes for participants",
    step2Title: "Date Proposals",
    datesHint:
      "Enter one candidate date/time per line, or click dates on the calendar to append them.",
    datesPlaceholder: "12/24 (Thu) 19:00~\n12/25 (Fri) 19:00~\n12/26 (Sat) 18:00~",
    calendarHelperTitle: "Quick-add from calendar",
    defaultTimeLabel: "Default time",
    timePresets: [
      { label: "19:00~", value: "19:00~" },
      { label: "12:00~", value: "12:00~" },
      { label: "20:00~", value: "20:00~" },
      { label: "No time", value: "" },
    ],
    customTimePlaceholder: "Custom (e.g., 18:30~)",
    clearDates: "Clear all",
    step3Title: "Create Event Page",
    createEventButton: "Create Attendance Table",
    creatingEventButton: "Creating...",
    recentEventsTitle: "Recently Created & Visited",
    recentEventsEmpty: "No recent events yet.",
    clearRecent: "Clear history",
    validationTitleRequired: "Please enter an event name.",
    validationDatesRequired: "Please enter at least one candidate date.",
    validationNameRequired: "Please enter your name.",
    genericError: "Something went wrong. Please try again.",
    createdBannerTitle: "Your event page is ready!",
    createdBannerDesc:
      "Copy and share this URL with participants so they can add their attendance right away.",
    copyLink: "Copy Link",
    copied: "Copied!",
    editEvent: "Edit Event",
    respondentsCount: (count) => `No. of respondents ${count}`,
    dateProposalsHeading: "Date Proposals",
    clickNameHint: "To change your attendance status, click your name.",
    downloadTable: "Download the table",
    scheduleColumn: "Schedule",
    commentRow: "Comment",
    noResponsesYet:
      "No responses yet. Click the button below to add the first attendance!",
    addAttendanceLine1: "Add",
    addAttendanceLine2: "Attendance",
    addFormTitle: "Add Attendance",
    editFormTitle: (name) => `Edit ${name}'s Attendance`,
    nameLabel: "Name",
    namePlaceholder: "Enter your display name",
    availabilityLabel: "Availability per date",
    setAllOk: "All ✓",
    setAllMaybe: "All ?",
    setAllNg: "All ✕",
    statusOk: "Available",
    statusMaybe: "Maybe",
    statusNg: "Unavailable",
    commentLabel: "Comment",
    commentPlaceholder: "e.g., Might be 30 mins late on the 24th!",
    submitAttendance: "Submit Attendance",
    saveChanges: "Save Changes",
    saving: "Saving...",
    cancel: "Cancel",
    deleteParticipant: "Delete response",
    deleteConfirm: (name) => `Delete ${name}'s attendance response?`,
    editEventPageTitle: "Edit Event & Date Proposals",
    backToEvent: "Back to Event",
    existingDatesTitle: "Date Proposals List",
    addNewDateBtn: "Add Proposal",
    addDateFromCalendarHint: "Click a date on the calendar to add a new option.",
    saveEventChanges: "Save Event Changes",
    dateRemovalWarning:
      "Removing an existing date will also delete participant responses for that date.",
    eventNotFoundTitle: "Event Not Found",
    eventNotFoundDesc:
      "This event URL may be incorrect or no longer exists.",
    goHome: "Create a New Event",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    monthFormat: (year, monthIndex) =>
      new Date(year, monthIndex, 1).toLocaleString("en-US", {
        month: "long",
        year: "numeric",
      }),
    formatCandidateDate: (month, day, weekdayIndex, timeSuffix) => {
      const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekdayIndex];
      const suffix = timeSuffix.trim() ? ` ${timeSuffix.trim()}` : "";
      return `${month}/${day} (${wd})${suffix}`;
    },
    bestDateBadge: "Top pick",
    footerNote: "Simple, sign-up-free group schedule polling",
    confirmedBannerLabel: "Final Schedule Confirmed",
    confirmedAttendeesSummary: (okCount, maybeCount) =>
      maybeCount > 0
        ? `${okCount} available · ${maybeCount} maybe`
        : `${okCount} available`,
    addToGoogleCalendar: "Add to Google Calendar",
    downloadIcs: "Apple / Calendar (.ics)",
    confirmThisDate: "Confirm",
    confirmedBadge: "Confirmed",
    unconfirmDate: "Unconfirm",
    confirmDateConfirmDialog: (dateLabel) =>
      `Confirm "${dateLabel}" as the final date?`,
    toastLinkCopied: "Share link copied!",
    toastAttendanceAdded: "Attendance submitted!",
    toastAttendanceUpdated: "Attendance updated!",
    toastAttendanceDeleted: "Response deleted.",
    toastDateConfirmed: (dateLabel) => `Confirmed "${dateLabel}"!`,
    toastConfirmationCleared: "Schedule confirmation cleared.",
    scrollTableHint: "Swipe horizontally to see all responses",
    switchRowsCols: "Switch rows and columns",
    attendeeColumn: "Attendee",
    totalRow: "Total",
  },
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "ja",
  setLocale: () => {},
  t: dictionaries.ja,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ja");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "ko" || saved === "ja" || saved === "en") {
        setLocaleState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <I18nContext.Provider
      value={{
        locale,
        setLocale,
        t: dictionaries[locale],
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
