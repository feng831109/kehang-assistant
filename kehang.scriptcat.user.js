// ==UserScript==
// @name         课航超星助手｜学习通·智慧树等多平台｜音视频连播·免费题库·AI 免费体验｜持续适配
// @name:zh-CN   课航超星助手｜学习通·智慧树等多平台｜音视频连播·免费题库·AI 免费体验｜持续适配
// @name:zh      课航超星助手｜学习通·智慧树等多平台｜音视频连播·免费题库·AI 免费体验｜持续适配
// @name:zh-TW   課航超星助手｜學習通·智慧樹等多平台｜影音連播·免費題庫·AI 免費體驗｜持續相容
// @name:en      Kehang Chaoxing Assistant | Multi-Platform Autoplay, Free Question Banks & AI Trial
// @namespace    local.chaoxing.autoplay
// @version      4.4.0.1
// @antifeature  payment AI 辅助答题使用课航服务并按有效答案次数收费；连播、翻页、截图与免费题库查询可直接使用。
// @antifeature  tracking 在线答题服务使用设备标识与版本进行授权和次数核对；题库查询会发送题干，AI 请求会发送题干、选项及必要截图，服务器记录访问 IP。
// @author       feng831109
// @homepageURL  https://kehang.vip/
// @supportURL   https://kehang.vip/help.html
// @icon         https://auth.kehang.vip/greasyfork/kehang-logo.png
// @description  支持超星学习通、智慧树等课程平台。题库查不到时可用免费 AI 补题，启用后首次使用自动开通。持续适配更多平台，跟进课程页面和播放器更新。
// @description:zh-CN 支持超星学习通、智慧树等课程平台。题库查不到时可用免费 AI 补题，启用后首次使用自动开通。持续适配更多平台，跟进课程页面和播放器更新。
// @description:zh-TW 支援超星學習通、智慧樹等課程平台。題庫找不到答案時可使用免費 AI，啟用後首次使用即自動開通。持續支援更多平台，跟進課程頁面與播放器更新。
// @description:en Supports Chaoxing, Zhihuishu and other course platforms. When the question bank has no match, the free AI trial starts on first use after opt-in. Ongoing updates follow changes to course pages and media players.
// @match        https://*.chaoxing.com/*
// @match        https://chaoxing.com/*
// @match        https://studyvideoh5.zhihuishu.com/*
// @match        https://studywisdomh5.zhihuishu.com/*
// @match        https://wisdom-mooc.zhihuishu.com/*
// @match        https://studentexamcomh5.zhihuishu.com/*
// @match        https://smartcourseexam.zhihuishu.com/*
// @match        https://examination.xuetangx.com/*
// @match        https://*.yuketang.cn/*
// @match        https://yuketang.cn/*
// @match        https://hike-teaching-center.polymas.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_xmlhttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.addValueChangeListener
// @grant        GM.xmlHttpRequest
// @grant        unsafeWindow
// @connect      sq.bioexps.com
// @connect      cx.icodef.com
// @connect      auth.kehang.vip
// ==/UserScript==

"use strict";
(async (
  legacyGet = typeof GM_getValue === "function" ? GM_getValue : null,
  legacySet = typeof GM_setValue === "function" ? GM_setValue : null,
  legacyRequest = typeof GM_xmlhttpRequest === "function"
    ? GM_xmlhttpRequest
    : null,
  legacyListen = typeof GM_addValueChangeListener === "function"
    ? GM_addValueChangeListener
    : null,
  manager = typeof GM === "undefined" ? null : GM,
) => {
  const runtimeMarker = "data-kehang-study-running";
  if (document.documentElement.hasAttribute(runtimeMarker)) return;
  const pageUrl = new URL(location.href);
  const course =
    pageUrl.searchParams.get("courseId") ||
    pageUrl.searchParams.get("courseid");

  async function initializeManagerStorage() {
    const values = new Map();
    const reads = new Map();
    const writes = new Map();
    const lastRead = new Map();
    const revisions = new Map();
    const listeners = new Set();
    const changed = (key) => revisions.set(key, (revisions.get(key) || 0) + 1);
    const watch = manager.addValueChangeListener?.bind(manager) || legacyListen;
    const refresh = async (key) => {
      await writes.get(key);
      if (reads.has(key)) return reads.get(key);
      const revision = revisions.get(key);
      const read = Promise.resolve()
        .then(() => manager.getValue(key))
        .then((value) => {
          if (revisions.get(key) === revision && !writes.has(key))
            values.set(key, value);
        })
        .finally(() => {
          lastRead.set(key, Date.now());
          reads.delete(key);
        });
      reads.set(key, read);
      return read;
    };
    const get = (key, fallback) => {
      if (!listeners.has(key) && watch) {
        listeners.add(key);
        Promise.resolve()
          .then(() =>
            watch(key, (_key, _old, value, remote) => {
              if (remote === false || writes.has(key)) return;
              changed(key);
              values.set(key, value);
            }),
          )
          .catch(() => listeners.delete(key));
      }
      const refreshInterval = key.startsWith("course-executor-v1-")
        ? 250
        : 2000;
      if (
        (!values.has(key) ||
          (!listeners.has(key) &&
            Date.now() - (lastRead.get(key) || 0) >= refreshInterval)) &&
        !reads.has(key) &&
        !writes.has(key)
      ) {
        void refresh(key).catch(() => {});
      }
      return values.get(key) === undefined ? fallback : values.get(key);
    };
    const set = (key, value) => {
      changed(key);
      const revision = revisions.get(key);
      values.set(key, value);
      const write = Promise.resolve(writes.get(key))
        .catch(() => {})
        .then(() => manager.setValue(key, value));
      writes.set(key, write);
      void write
        .catch(() => {
          if (revisions.get(key) === revision) values.delete(key);
        })
        .finally(() => {
          if (writes.get(key) === write) writes.delete(key);
        });
      return write;
    };
    const keys = [
      "kehang-trial-v1",
      "kehang-trial-selected-v1",
      "kehang-trial-claim-v1",
      "kehang-trial-consent-v1",
      "kehang-trial-status-v1",
      "kehang-agreement-v1",
      "course-license-v1",
      "license-device-id-v1",
      "kehang-service-info",
      "kehang-simple-consent-v1",
      "kehang-feedback-history-v1",
      "kehang-prefer-fanya",
      "kehang-panel-collapsed",
      "kehang-settings-section",
      "playback-rate",
      "playback-muted",
      "quiz-option-seconds",
      "quiz-question-seconds",
      "quiz-submit-seconds",
    ];
    if (/^\d+$/.test(course || "")) {
      const chapter =
        pageUrl.searchParams.get("chapterId") ||
        pageUrl.searchParams.get("chapterid") ||
        pageUrl.pathname;
      keys.push("quiz-checkpoint-v2-" + course + ":" + chapter);
      keys.push(
        ...[
          "course-overrides-enabled-",
          "course-overrides-v1-",
          "playback-scope-",
          "quiz-study-mode-",
          "api-quiz-",
          "video-quiz-mode-",
          "quiz-wrong-action-",
          "quiz-auto-submit-",
          "quiz-minimum-rate-",
          "quiz-checkpoint-",
          "course-executor-v1-",
          "enabled-",
        ].map((prefix) => prefix + course),
      );
    }
    await Promise.allSettled(keys.map(refresh));
    return { get, set, refresh };
  }

  function modernManagerRequest(details) {
    const request = manager?.xmlHttpRequest || manager?.xmlhttpRequest;
    let finished = false,
      handle,
      timer;
    const finish = (event, response) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      details[event]?.(response);
    };
    const abort = () => {
      finish("onabort");
      try {
        handle?.abort?.();
      } catch {
        /* Already settled. */
      }
    };
    if (!request) {
      queueMicrotask(() => finish("onerror"));
      return { abort };
    }
    try {
      if (details.timeout > 0)
        timer = setTimeout(() => {
          finish("ontimeout");
          try {
            handle?.abort?.();
          } catch {
            /* Already settled. */
          }
        }, details.timeout);
      handle = request.call(manager, {
        ...details,
        onload: (response) => finish("onload", response),
        onerror: (response) => finish("onerror", response),
        ontimeout: (response) => finish("ontimeout", response),
        onabort: (response) => finish("onabort", response),
      });
      if (typeof handle?.then === "function")
        Promise.resolve(handle).then(
          (response) => finish("onload", response),
          (error) =>
            finish(
              error?.name === "AbortError"
                ? "onabort"
                : error?.name === "TimeoutError"
                  ? "ontimeout"
                  : "onerror",
              error,
            ),
        );
    } catch (error) {
      queueMicrotask(() => finish("onerror", error));
    }
    return { abort };
  }

  const managerStorage =
    legacyGet && legacySet
      ? null
      : manager?.getValue && manager?.setValue
        ? await initializeManagerStorage()
        : null;
  const GM_getValue = managerStorage?.get || legacyGet;
  const GM_setValue = managerStorage?.set || legacySet;
  const GM_xmlhttpRequest = legacyRequest || modernManagerRequest;
  if (
    !GM_getValue ||
    !GM_setValue ||
    document.documentElement.hasAttribute(runtimeMarker)
  )
    return;
  document.documentElement.setAttribute(runtimeMarker, "");

  const scriptVersion = "4.4.0.1";
  const publishedLicenseServer = "https://auth.kehang.vip";
  const licenseHome = ["", "https://sq.bioexps.com"].includes(
    publishedLicenseServer,
  )
    ? "https://auth.kehang.vip"
    : publishedLicenseServer;
  const helpHome = "https://kehang.vip/help.html";
  const purchaseHome = "https://kehang.vip/buy.html";

  const courseParams = pageUrl.searchParams;
  const COURSE_ID =
    courseParams.get("courseId") || courseParams.get("courseid");
  const CHANNEL = "local-chaoxing-autoplay-v1";
  const isTop = window === window.top;
  const validOrigin = (origin) => {
    try {
      const url = new URL(origin);
      return (
        url.protocol === "https:" &&
        (url.hostname === "chaoxing.com" ||
          url.hostname.endsWith(".chaoxing.com"))
      );
    } catch {
      return false;
    }
  };
  const post = (target, origin, payload) => {
    try {
      target.postMessage({ channel: CHANNEL, ...payload }, origin);
    } catch {
      /* Frame closed. */
    }
  };
  const controllerPage =
    isTop &&
    location.pathname.includes("/mycourse/studentstudy") &&
    /^\d+$/.test(COURSE_ID || "");

  function courseSetting(key, fallback) {
    if (
      controllerPage &&
      GM_getValue("course-overrides-enabled-" + COURSE_ID, false)
    ) {
      const overrides = GM_getValue("course-overrides-v1-" + COURSE_ID, {});
      if (Object.prototype.hasOwnProperty.call(overrides, key))
        return overrides[key];
    }
    return GM_getValue(key, fallback);
  }
  function saveScopedSetting(key, value) {
    if (
      controllerPage &&
      GM_getValue("course-overrides-enabled-" + COURSE_ID, false)
    ) {
      const name = "course-overrides-v1-" + COURSE_ID;
      GM_setValue(name, { ...GM_getValue(name, {}), [key]: value });
    } else GM_setValue(key, value);
  }
  const diagnosticEvents = [];
  let diagnosticRoot = null;
  const logLevels = { info: "信息", warn: "注意", error: "错误" };
  // Log text is selected from fixed entries. Page text and server responses can contain private data.
  const logMessages = {
    runtime_event: ["info", "当前任务状态已更新", "到主面板查看当前进度。"],
    agreement_required: [
      "warn",
      "使用前需要确认用户协议",
      "点击「开启连播」，阅读并确认用户协议。",
    ],
    playback_stopped: [
      "info",
      "连播已停止",
      "需要继续时，点击主面板的「开启连播」。",
    ],
    scanning: [
      "info",
      "正在识别本页内容",
      "等课程内容和播放器加载。页面已加载时，可以先手动启动播放器。",
    ],
    loading: [
      "info",
      "正在等待当前页加载",
      "等视频、课件或测验内容出现。如果页面一直空白，请刷新当前页后再开启连播。",
    ],
    media_starting: ["info", "正在启动播放器", "稍候查看进度条是否开始前进。"],
    media_playing: [
      "info",
      "正在播放音视频",
      "视频或音频自然结束后会检查本页其余任务。",
    ],
    media_sync: [
      "info",
      "正在同步播放器状态",
      "正在向当前播放器请求最新状态。",
    ],
    media_sync_timeout: [
      "warn",
      "播放器暂未响应",
      "查看视频是否已加载，或在当前播放器手动播放。播放器返回状态后会自动恢复检测。",
    ],
    media_buffering: [
      "info",
      "媒体正在缓冲",
      "稍候查看播放进度。如果长时间没有变化，请检查网络，再尝试手动播放。",
    ],
    media_manual_pause: [
      "warn",
      "播放器已暂停",
      "想继续观看时，在页面播放器上点「播放」。",
    ],
    media_blocked: [
      "warn",
      "浏览器拦截了自动播放",
      "在当前播放器上手动点一次「播放」。",
    ],
    media_retry: [
      "warn",
      "正在重试启动媒体",
      "稍候查看进度变化。也可以在当前播放器上点「播放」。",
    ],
    media_retry_limit: [
      "error",
      "播放器重试后仍未启动",
      "手动播放并确认进度有变化，再点「开启连播」。",
    ],
    media_stalled: [
      "error",
      "媒体长时间没有进度",
      "检查网络和播放器。手动播放正常后，再点「开启连播」。",
    ],
    media_refreshing: [
      "warn",
      "视频弹题后进度回退，正在刷新当前页",
      "稍候等页面重新加载，再查看视频进度。",
    ],
    media_rollback: [
      "warn",
      "视频弹题后进度回退",
      "刷新当前课程页后，从播放器继续观看。若再次回退，请在播放器上手动继续。",
    ],
    task_pending: [
      "warn",
      "当前页仍有未完成任务点",
      "查看任务点标记，先打开当前页尚未完成的视频、课件或测验。",
    ],
    task_ready: ["info", "本页任务点已检查", "等待脚本查找页面的下一页入口。"],
    navigation_started: [
      "info",
      "已点击页面的下一页",
      "稍候确认内容或章节已切换。",
    ],
    navigation_ok: ["info", "已进入新的课程内容", "等新页面完成识别和加载。"],
    navigation_locked: [
      "warn",
      "下一节尚未解锁",
      "按页面提示完成前置任务，解锁后再继续。",
    ],
    navigation_missing: [
      "warn",
      "当前页无法使用下一页入口",
      "检查页面底部和课程目录。可以手动进入下一节，或确认当前已是最后一节。",
    ],
    navigation_timeout: [
      "error",
      "点击后未确认页面切换",
      "查看页面是否弹出任务提示。手动点一次「下一页」或「下一节」，切换完成后再开启连播。",
    ],
    navigation_cycle: [
      "warn",
      "发现重复翻页，连播已暂停",
      "在目录中核对当前章节，再手动进入正确的下一节。",
    ],
    navigation_backward: [
      "warn",
      "检测到翻页指向前一节",
      "在目录中核对章节顺序，手动打开要学习的章节。",
    ],
    lease_wait: [
      "warn",
      "当前页未取得课程的操作权",
      "关闭或停止同课程的其他连播标签，再回到本页点「开启连播」。",
    ],
    verification_wait: [
      "warn",
      "平台需要人工验证",
      "在超星页面完成验证。确认提示关闭后，再继续当前任务。",
    ],
    quiz_manual: [
      "warn",
      "测验或视频弹题需要手动处理",
      "先核对当前页面的题目、选项和提交反馈，再决定是否继续。",
    ],
    practice_manual: [
      "warn",
      "当前题目需要手动作答",
      "请在课程页面答题。自动答题用于课程明确允许辅助的练习。",
    ],
    quiz_skip: ["info", "按设置处理章节测验", "稍候查看页面是否进入下一节。"],
    quiz_progress: [
      "info",
      "正在处理当前测验",
      "在页面保留当前测验，等选项和进度更新。",
    ],
    shared_bank_unavailable: [
      "warn",
      "课航共享题库暂未完成查询",
      "可以稍后重试，也可以在复习题库管理中检查查询设置。",
    ],
    quiz_completed: [
      "info",
      "当前章节测验任务点已完成",
      "等待同页其余任务检查和页面切换。下一节锁定时，请按平台提示处理。",
    ],
    live_scheduled: [
      "info",
      "直播尚未开播",
      "请查看平台的直播时间，开播后进入课堂。",
    ],
    live_active: [
      "info",
      "正在直播",
      "进入平台直播间观看，等待平台确认任务完成。",
    ],
    live_replay: [
      "info",
      "当前任务是直播回看",
      "请在平台页面打开回看，完成后会检查任务点。",
    ],
    live_waiting: [
      "warn",
      "正在等待直播任务完成",
      "请查看直播入口、回看或平台的完成要求。确认完成后会检查下一项。",
    ],
    quiz_paused: [
      "warn",
      "自动测验已暂停",
      "查看主面板的详细原因和超星页面提示。可以手动处理，或在确认进度后继续当前任务。",
    ],
    quiz_submit_disabled: [
      "info",
      "自动提交已关闭，保留当前答题进度",
      "在答题页核对并手动提交，或在「设置 → 播放与任务」开启自动提交后继续。",
    ],
    quiz_below_threshold: [
      "warn",
      "确认可用答案的比例未达到门槛",
      "在答案工作台查看待核对题目。核对后可提交，已有答案可以复用。",
    ],
    quiz_review_required: [
      "warn",
      "还有题目待补全或核对",
      "请核对当前页面或在答案工作台补全这些题目。",
    ],
    quiz_retry_wait: [
      "info",
      "正在等待平台显示重做入口",
      "等成绩页加载完整。如果重做次数已用完，可查看已保存的成绩。",
    ],
    quiz_submission: [
      "info",
      "正在等待或核对提交结果",
      "先在页面确认提交结果，避免重复提交。",
    ],
    quiz_failed: [
      "error",
      "自动测验暂未完成",
      "先核对当前题目和页面反馈，再使用「重试自动测验」或手动处理。",
    ],
    screenshot: [
      "info",
      "正在准备题目截图",
      "等截图预览出现后，点击需要的图片复制。",
    ],
    screenshot_ready: [
      "info",
      "题目截图已准备好",
      "点击预览中的图片就能复制。看完后可以重新开启连播。",
    ],
    screenshot_closed: [
      "info",
      "截图预览已关闭",
      "需要继续学习时，点击主面板的「开启连播」。",
    ],
    screenshot_empty: [
      "warn",
      "本页暂未识别到可截图的题目",
      "打开「章节测验」，等题目加载后点击预览中的「重新识别并截图」。",
    ],
    screenshot_partial: [
      "warn",
      "部分题目截图未完成",
      "可以先复制已有的图片。等题目加载完后，点击「重新识别并截图」。",
    ],
    screenshot_failed: [
      "error",
      "截图未生成",
      "查看截图预览中的提示。等题目加载完后，点击「重新识别并截图」。",
    ],
    ai_request: ["info", "正在请求 AI 答案", "等待当前分组返回。"],
    ai_answers_charged: [
      "info",
      "已生成答案并扣除对应次数",
      "可在「设置 → 答题与题库」查看剩余次数。",
    ],
    ai_answers_reused: [
      "info",
      "本次返回未扣除答题次数",
      "在答案工作台核对返回内容。",
    ],
    ai_code_required: [
      "warn",
      "AI 答题需要次数码",
      "到「设置 → 答题与题库」保存次数码，也可以截图后手动处理。",
    ],
    ai_quota: [
      "warn",
      "答题次数不足",
      "先查看「设置 → 答题与题库」的余额，再决定购买次数、切换次数码或手动作答。",
    ],
    ai_code_invalid: [
      "warn",
      "答题次数码暂不可用",
      "在「设置 → 答题与题库」重新查询次数码。旧码请核对有效期。",
    ],
    ai_busy: [
      "warn",
      "答题服务正在处理其他请求",
      "等待当前请求结束后，再重试同一批次。",
    ],
    ai_rate_limit: ["warn", "答题请求过于频繁", "等一会儿再重试同一批次。"],
    ai_quota_unavailable: [
      "error",
      "暂时无法查询答题次数",
      "稍后到「设置 → 答题与题库」重新查询。余额恢复显示后再继续。",
    ],
    ai_disabled: [
      "warn",
      "后台 AI 服务暂未启用",
      "可以先截图手动处理。需要使用 AI 时请联系后台管理员。",
    ],
    ai_network: ["error", "无法连接答题服务", "先检查网络，再重试同一批次。"],
    ai_timeout: [
      "error",
      "等待 AI 答案超时",
      "重试原批次以取回已经生成的答案，已结算的同批答案会复用。",
    ],
    ai_error: [
      "error",
      "AI 服务未返回可用结果",
      "稍后重试同一批次，或截图后手动处理。",
    ],
    ai_cancelled: [
      "info",
      "AI 请求已取消",
      "如需继续，重试原批次可取回已生成的答案。",
    ],
    ai_vision: [
      "warn",
      "当前题目需要识别图片",
      "检查「设置 → 答题与题库」，或截图后手动处理。",
    ],
    defaults_restored: [
      "info",
      "已恢复默认播放和任务设置",
      "在「设置 → 播放与任务」可查看恢复后的选项。",
    ],
  };
  function diagnostic(code, http = null) {
    if (!Object.hasOwn(logMessages, code)) code = "runtime_event";
    const [level] = logMessages[code];
    const last = diagnosticEvents.at(-1),
      now = Date.now();
    if (
      last?.code === code &&
      last.level === level &&
      JSON.stringify(last.http || null) === JSON.stringify(http) &&
      now - Date.parse(last.at) < 30000
    ) {
      last.count = (last.count || 1) + 1;
      last.at = new Date(now).toISOString();
    } else
      diagnosticEvents.push({
        at: new Date(now).toISOString(),
        code,
        level,
        count: 1,
        ...(http ? { http } : {}),
      });
    if (diagnosticEvents.length > 200) diagnosticEvents.shift();
    diagnosticRoot?.dispatchEvent(new Event("kh-log"));
  }
  function readableLogEntry(event) {
    const [level, message, nextStep] =
      logMessages[event.code] || logMessages.runtime_event;
    return { ...event, severity: logLevels[level], message, nextStep };
  }
  function logSnapshot() {
    return diagnosticEvents.map(readableLogEntry);
  }

  const statusLogRules = [
    [/验证码|人工验证/, "verification_wait"],
    [/阅读并同意用户协议/, "agreement_required"],
    [/另一标签页|操作权|执行权/, "lease_wait"],
    [/弹题后视频回退，正在刷新/, "media_refreshing"],
    [/弹题.+回退/, "media_rollback"],
    [/浏览器阻止自动播放/, "media_blocked"],
    [/手动暂停/, "media_manual_pause"],
    [/媒体启动重试达到上限/, "media_retry_limit"],
    [/连续确认媒体.+无进度/, "media_stalled"],
    [/重新启动播放|仍暂停，准备重试/, "media_retry"],
    [/媒体正在缓冲/, "media_buffering"],
    [/同步播放器状态|播放器状态暂未更新/, "media_sync"],
    [/正在播放；结束后/, "media_playing"],
    [/启动播放器|确认播放进度|点击播放按钮/, "media_starting"],
    [/检测到重复翻页/, "navigation_cycle"],
    [/阻止返回上一页/, "navigation_backward"],
    [/无未完成任务点|继续检查同页/, "task_ready"],
    [/任务点未完成|未完成的任务点|仍有未完成媒体/, "task_pending"],
    [/测验按设置跳过|准备跳过/, "quiz_skip"],
    [/截图预览已关闭/, "screenshot_closed"],
    [/未识别到题目/, "screenshot_empty"],
    [/截图完成/, "screenshot_ready"],
    [/正在截图|正在截取|正在刷新题目识别/, "screenshot"],
    [/答题次数不足|次数余额不足/, "ai_quota"],
    [/添加答题次数码|填写答题次数码/, "ai_code_required"],
    [/需要支持图片|图片能力/, "ai_vision"],
    [/正在请求第|正在请求 AI 作答/, "ai_request"],
    [/自动测验.*(?:失败|超时)/, "quiz_failed"],
    [/自动测验已暂停|已停止旧测验操作/, "quiz_paused"],
    [/手动处理|手动作答|手动选择|请返回成绩页|视频弹题等待反馈/, "quiz_manual"],
    [/等待.+加载/, "loading"],
    [/提交|交卷/, "quiz_submission"],
    [/连播已停止|已暂停连播|自动测验已停止/, "playback_stopped"],
    [/自动测验|视频弹题/, "quiz_progress"],
    [/正在寻找视频|正在识别当前页/, "scanning"],
  ];
  function statusLogCode(message) {
    return statusLogRules.find(([pattern]) => pattern.test(message))?.[1];
  }

  let controllerOrigin = isTop ? location.origin : null;
  let configured = isTop;
  let enabled = false;
  const defaultLicenseServer = licenseHome || "https://auth.kehang.vip";
  const licenseStorageKey = "course-license-v1";
  const installationDeviceKey = "license-device-id-v1";
  let installingDevice;
  function ensureInstallationDevice() {
    const stored = GM_getValue(installationDeviceKey, "");
    if (/^[a-f0-9]{64}$/.test(stored)) return Promise.resolve(stored);
    if (installingDevice) return installingDevice;
    const getOrCreate = async () => {
      if (managerStorage) await managerStorage.refresh(installationDeviceKey);
      const existing = GM_getValue(installationDeviceKey, "");
      if (/^[a-f0-9]{64}$/.test(existing)) return existing;
      const generated = [...crypto.getRandomValues(new Uint8Array(32))]
        .map((value) => value.toString(16).padStart(2, "0"))
        .join("");
      await GM_setValue(installationDeviceKey, generated);
      return generated;
    };
    installingDevice = (
      navigator.locks?.request
        ? navigator.locks.request("kehang-installation-device", getOrCreate)
        : getOrCreate()
    ).finally(() => {
      installingDevice = null;
    });
    return installingDevice;
  }
  let savedLicense = controllerPage
    ? GM_getValue(licenseStorageKey, null)
    : null;
  if (
    licenseHome === "https://auth.kehang.vip" &&
    savedLicense?.origin === "https://sq.bioexps.com"
  )
    savedLicense = { ...savedLicense, origin: licenseHome };
  if (licenseHome && savedLicense?.origin !== licenseHome) savedLicense = null;
  let checkingLicense = null;
  let renderLicense = () => {};
  let renderUpdate = () => {};
  let latestRelease = null;
  let updateMessage = "可检查当前服务器上的新版脚本";
  let checkingUpdate = false;
  let updateCheckAt = 0,
    updateCheckedAt = 0,
    updateFailures = 0;
  let balanceMessage = "";
  let balanceGeneration = 0;
  let frameConsent = false;
  const licenseNow = () => performance.now();
  const localFeaturesAllowed = () => (isTop ? agreed() : frameConsent);

  function licenseOrigin(value) {
    let url;
    try {
      url = new URL(value.trim());
    } catch {
      throw new Error("请填写授权后台的完整地址");
    }
    const local =
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname);
    if (
      (!local && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      /%(?:2f|5c)|\\/i.test(url.pathname)
    )
      throw new Error("请填写 HTTPS 授权后台地址，可包含部署子目录");
    return url.origin + url.pathname.replace(/\/+$/, "");
  }

  const licenseServerAddress = () =>
    licenseHome || savedLicense?.origin || defaultLicenseServer;
  const serverEndpoint = (base, route) =>
    licenseOrigin(base) + "/index.php?route=" + route;

  const AGREEMENT_VERSION = "2026-12-11-v2";
  const AGREEMENT_KEY = "kehang-agreement-v1";
  const agreed = () =>
    GM_getValue(AGREEMENT_KEY, "") === AGREEMENT_VERSION &&
    GM_getValue("kehang-simple-consent-v1", false) === true;
  let assistantInfo = null;
  let renderAssistant = () => {};
  const savedTrial = () => GM_getValue("kehang-trial-v1", null);
  const paidBalance = () =>
    controllerPage ? savedLicense : GM_getValue(licenseStorageKey, null);
  const freeAiConsent = () =>
    GM_getValue("kehang-trial-consent-v1", true) === true;
  const trialSelected = () => {
    const preference = GM_getValue("kehang-trial-selected-v1", null);
    return (
      preference === true ||
      !paidBalance()?.key ||
      (preference !== false && Boolean(savedTrial()?.trialToken))
    );
  };
  const savedBalance = () =>
    trialSelected() ? (freeAiConsent() ? savedTrial() : null) : paidBalance();
  const hasAiBalance = () =>
    !!(savedBalance()?.key || savedBalance()?.trialToken);
  const canRequestAi = () =>
    hasAiBalance() || (trialSelected() && freeAiConsent());
  const trialCacheKey = "kehang-trial-status-v1";
  const trialCacheScope = (credentials) =>
    (licenseHome || defaultLicenseServer) +
    ":" +
    (credentials?.trialToken?.slice(-16) || "public");
  const cachedTrial = () => {
    const cached = GM_getValue(trialCacheKey, null);
    return cached?.scope === trialCacheScope(savedTrial()) &&
      cached.data?.trial === true
      ? cached
      : null;
  };
  const freshTrialCache = (cached) => {
    const age = Date.now() - cached?.fetchedAt;
    return cached && age >= 0 && age < (cached.data.claimed ? 120000 : 300000);
  };
  let trialActivation;
  let trialStatus;
  let trialClockOffset = cachedTrial()?.offset || 0;
  let trialStatusRequest;
  let trialStatusError = "";
  let trialStatusRetryAt = 0;
  let trialStatusRevision = 0;
  let trialBoundaryTimer;
  let trialLastCallAt = 0;

  function trialPhase(data) {
    if (!data) return "unknown";
    const now = Date.now() + trialClockOffset;
    if (data.claimed) {
      if (data.state === "revoked" || data.enabled === false) return "disabled";
      if (data.state === "expired" || Date.parse(data.expiresAt) <= now)
        return "ended";
      return "open";
    }
    if (data.serviceEnabled === false || data.phase === "disabled")
      return "disabled";
    if (data.mode === "campaign") {
      if (Date.parse(data.campaignStartAt) > now) return "upcoming";
      if (Date.parse(data.campaignEndAt) <= now) return "ended";
    }
    return data.serviceEnabled === true
      ? "open"
      : data.phase || (data.enabled ? "open" : "disabled");
  }

  function displayTrial(data, offset) {
    trialStatus = data;
    trialClockOffset = offset;
    trialStatusError = "";
    clearTimeout(trialBoundaryTimer);
    const now = Date.now() + offset;
    const boundary = [
      data.claimed ? data.expiresAt : data.campaignStartAt,
      data.claimed ? null : data.campaignEndAt,
    ]
      .map(Date.parse)
      .filter((time) => time > now)
      .sort((a, b) => a - b)[0];
    if (boundary)
      trialBoundaryTimer = setTimeout(
        () => displayTrial(data, offset),
        Math.min(2147480000, boundary - now + 25),
      );
    if (trialSelected() && data.claimed) setAssistantInfo(data);
    else renderLicense();
  }

  function saveTrialStatus(
    data,
    credentials,
    fetchedAt = Date.now(),
    offset = Date.parse(data.serverTime) - fetchedAt,
  ) {
    const { trialToken, ...status } = data;
    const clockOffset = Number.isFinite(offset) ? offset : 0;
    ++trialStatusRevision;
    trialStatusRetryAt = 0;
    displayTrial(status, clockOffset);
    try {
      const write = GM_setValue(trialCacheKey, {
        data: status,
        scope: trialCacheScope(credentials),
        fetchedAt,
        offset: clockOffset,
      });
      Promise.resolve(write).catch(() => {});
    } catch {}
  }

  async function ensureAiBalance(manual = false) {
    const existing = trialSelected() && manual ? savedTrial() : savedBalance();
    if (existing?.key) return existing;
    const cached = cachedTrial();
    if (freshTrialCache(cached) && trialPhase(cached.data) !== "open") {
      throw Object.assign(new Error(freeAiStatusText(cached.data)), {
        logCode: "ai_code_required",
      });
    }
    if (existing?.trialToken) return existing;
    if (!trialSelected() || !(manual || freeAiConsent()) || !agreed()) {
      throw Object.assign(
        new Error(
          "请在「答题与题库」允许自动使用免费 AI，或手动发起 AI 查询。",
        ),
        { logCode: "ai_code_required" },
      );
    }
    if (!trialActivation)
      trialActivation = (async () => {
        if (managerStorage) {
          await Promise.all(
            ["kehang-trial-v1", "kehang-trial-claim-v1"].map((key) =>
              managerStorage.refresh(key),
            ),
          );
          if (savedTrial()?.trialToken) return savedTrial();
        }
        const deviceId = await ensureInstallationDevice();
        let claimSecret = GM_getValue("kehang-trial-claim-v1", "");
        if (!/^[a-f0-9]{64}$/.test(claimSecret)) {
          claimSecret = await billingTaskHash(
            "kehang-trial-activation-v1:" + deviceId,
          );
          await GM_setValue("kehang-trial-claim-v1", claimSecret);
        }
        const data = await assistantRequest(
          "trial-activate",
          {
            claimSecret,
            trialConsent: true,
            agreementVersion: AGREEMENT_VERSION,
          },
          null,
          {},
        );
        if (!/^[a-f0-9]{64}$/.test(data.trialToken || ""))
          throw new Error("免费 AI 凭据无效，请稍后重试。");
        const credentials = {
          trialToken: data.trialToken,
          origin: licenseHome,
        };
        await GM_setValue("kehang-trial-v1", credentials);
        saveTrialStatus(data, credentials);
        return credentials;
      })().finally(() => {
        trialActivation = null;
      });
    const credentials = await trialActivation;
    if (!trialSelected() || !(manual || freeAiConsent()))
      throw new Error("免费 AI 选择已更改，请重新发起查询。");
    return credentials;
  }

  function refreshFreeAiStatus(force = false) {
    const cached = cachedTrial();
    const credentials = savedTrial();
    if (!force && freshTrialCache(cached)) {
      if (
        cached.data !== trialStatus ||
        (trialSelected() && cached.data.claimed && !assistantInfo?.trial)
      ) {
        displayTrial(cached.data, cached.offset || 0);
      }
      return Promise.resolve(cached.data);
    }
    if (!force && !trialStatusRequest && Date.now() < trialStatusRetryAt)
      return Promise.resolve(trialStatus);
    if (!trialStatusRequest) {
      const revision = trialStatusRevision;
      const request = credentials?.trialToken
        ? assistantRequest("trial-status", {}, null, credentials)
        : assistantRequest("trial-info", {}, null, {});
      trialStatusRequest = request
        .then((data) => {
          if (
            revision !== trialStatusRevision ||
            trialCacheScope(credentials) !== trialCacheScope(savedTrial())
          )
            return trialStatus;
          if (data.trial !== true || !data.quota)
            throw new Error("暂时无法读取免费额度");
          saveTrialStatus(data, credentials);
          return trialStatus;
        })
        .catch((error) => {
          if (revision === trialStatusRevision) {
            trialStatusRetryAt = Date.now() + 60000;
            trialStatusError = "免费额度暂时无法同步，可稍后刷新。";
            renderLicense();
          }
          throw error;
        })
        .finally(() => {
          trialStatusRequest = null;
        });
    }
    return trialStatusRequest;
  }

  const answerErrorLog = new Map([
    ["license_denied", "ai_code_invalid"],
    ["quota_insufficient", "ai_quota"],
    ["request_busy", "ai_busy"],
    ["service_busy", "ai_busy"],
    ["rate_limit", "ai_rate_limit"],
    ["ai_disabled", "ai_disabled"],
    ["ai_unavailable", "ai_disabled"],
    ["vision_disabled", "ai_vision"],
    ["quota_unavailable", "ai_quota_unavailable"],
    ["trial_expired", "ai_quota"],
    ["trial_unavailable", "ai_disabled"],
    ["trial_not_open", "ai_disabled"],
  ]);
  async function assistantRequest(
    route,
    payload = {},
    run = null,
    credentials = savedBalance(),
    assertCurrent,
  ) {
    if (!localFeaturesAllowed()) throw new Error("请先阅读并同意用户协议");
    const trialAction = route.startsWith("trial-") ? route.slice(6) : null;
    const publicInfo = trialAction === "info";
    const deviceId = publicInfo ? undefined : await ensureInstallationDevice();
    assertCurrent?.();
    return new Promise((resolve, reject) => {
      const fail = (code, message, http = null) => {
        if (run) run.request = null;
        if (route === "answers" || route === "status") diagnostic(code, http);
        reject(Object.assign(new Error(message), { logCode: code }));
      };
      const useTrial =
        trialAction ||
        (credentials?.trialToken && ["answers", "status"].includes(route));
      if (!credentials?.key && !useTrial) {
        fail(
          "ai_code_required",
          credentials?.trialToken
            ? "体验反馈可通过帮助中心提交；此功能需要次数码"
            : "请在设置中启用免费 AI 或添加答题次数码",
        );
        return;
      }
      const request = GM_xmlhttpRequest({
        method: publicInfo ? "GET" : "POST",
        url: serverEndpoint(
          licenseHome || credentials?.origin || defaultLicenseServer,
          (useTrial ? "trial/" : "assistant/") + (trialAction || route),
        ),
        anonymous: true,
        redirect: "error",
        timeout:
          route === "answers"
            ? ((assistantInfo?.timeout || (useTrial ? 60 : 300)) + 20) * 1000
            : 12000,
        ...(publicInfo
          ? {}
          : {
              headers: { "Content-Type": "application/json" },
              data: JSON.stringify({
                ...payload,
                key: credentials?.key,
                trialToken: credentials?.trialToken,
                deviceId,
                clientVersion: scriptVersion,
              }),
            }),
        onload(response) {
          if (run) run.request = null;
          let data;
          try {
            data = JSON.parse(response.responseText);
          } catch {
            fail("ai_error", "后台响应无法识别");
            return;
          }
          if (!data || typeof data !== "object" || Array.isArray(data)) {
            fail("ai_error", "后台响应无法识别");
            return;
          }
          if (response.status !== 200) {
            const reason =
              typeof data.message === "string" && data.message
                ? data.message
                : "答题服务暂不可用";
            const errorCode =
              typeof data.code === "string" &&
              /^[a-z][a-z0-9_]{0,63}$/.test(data.code)
                ? data.code
                : "unknown";
            fail(
              answerErrorLog.get(errorCode) ||
                (response.status === 429 ? "ai_busy" : "ai_error"),
              reason + "（HTTP " + response.status + "，" + errorCode + "）",
              {
                status: Number(response.status) || 0,
                code: answerErrorLog.has(errorCode)
                  ? errorCode
                  : "service_error",
              },
            );
            return;
          }
          resolve(data);
        },
        onerror() {
          fail("ai_network", "无法连接答题服务，请稍后重试");
        },
        ontimeout() {
          fail(
            "ai_timeout",
            "答题服务等待超时，重试同一批次可取回已生成的答案",
          );
        },
        onabort() {
          fail(
            "ai_cancelled",
            "请求已取消。若服务端已经生成答案，重试可免费取回",
          );
        },
      });
      if (run) run.request = request;
    });
  }
  async function refreshAssistant(force = false) {
    const generation = balanceGeneration;
    if (trialSelected()) return refreshFreeAiStatus(force);
    const data = await assistantRequest("status");
    if (generation !== balanceGeneration) throw new Error("答题次数码已更换");
    setAssistantInfo(data);
    return assistantInfo;
  }
  function setAssistantInfo(data) {
    if (Boolean(data.trial) !== trialSelected()) {
      renderAssistant();
      renderLicense();
      return;
    }
    assistantInfo = data;
    GM_setValue("kehang-service-info", {
      images: assistantInfo.images,
      batchSize: assistantInfo.batchSize,
      timeout: assistantInfo.timeout,
      enabled: assistantInfo.enabled,
    });
    balanceMessage = "";
    renderAssistant();
    renderLicense();
  }
  function applyAnswerQuota(data, credentials) {
    if (!data.quota) return;
    if (
      credentials.trialToken &&
      trialStatus?.claimed &&
      credentials.trialToken === savedTrial()?.trialToken
    ) {
      saveTrialStatus(
        { ...trialStatus, quota: data.quota },
        credentials,
        cachedTrial()?.fetchedAt || Date.now(),
        trialClockOffset,
      );
      return;
    }
    const selected = savedBalance();
    if (
      assistantInfo &&
      (credentials.trialToken
        ? selected?.trialToken === credentials.trialToken
        : selected?.key === credentials.key)
    ) {
      assistantInfo.quota = data.quota;
      renderAssistant();
    }
    renderLicense();
  }
  function freeAiStatusText(data) {
    if (!data?.quota) return trialStatusError || "免费次数待同步";
    const date = (value) =>
      new Date(value).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      });
    const phase = trialPhase(data);
    if (data.claimed) {
      if (phase === "disabled") return "免费 AI 已停用";
      if (phase === "ended") return "赠送次数已到期";
      return (
        "赠送 " +
        data.quota.granted +
        " 次 · 剩余 " +
        data.quota.remaining +
        " 次 · " +
        date(data.expiresAt) +
        " 到期"
      );
    }
    if (phase === "upcoming")
      return "免费活动 " + date(data.campaignStartAt) + " 开始";
    if (phase === "ended") return "本期免费活动已结束";
    if (phase !== "open") return "免费 AI 暂未开放";
    const deadline =
      data.mode === "campaign" && data.campaignEndAt
        ? " · 到期 " + date(data.campaignEndAt) + "（北京时间）"
        : " · 首次使用起 " + data.days + " 天有效";
    return "赠送 " + data.quota.granted + " 次" + deadline;
  }
  function balanceStatus() {
    if (balanceMessage) return balanceMessage;
    if (
      trialSelected() &&
      trialStatus?.claimed &&
      trialPhase(trialStatus) === "open"
    )
      return "免费 AI 剩余 " + trialStatus.quota.remaining + " 次";
    if (trialSelected() && trialStatus) return freeAiStatusText(trialStatus);
    if (assistantInfo?.quota?.mode === "quota")
      return "剩余答题 " + assistantInfo.quota.remaining + " 次";
    if (assistantInfo?.quota?.mode === "legacy")
      return (
        "旧码权益有效" +
        (assistantInfo.expiresAt
          ? " · 到期 " + new Date(assistantInfo.expiresAt).toLocaleDateString()
          : "")
      );
    return savedLicense?.key
      ? "已保存次数码 · 待查询"
      : "连播与截图免费 · AI 答题按次";
  }
  function consentView(root, done = () => {}) {
    if (root.querySelector("#kh-consent")) return;
    const view = document.createElement("div");
    view.id = "kh-consent";
    view.className = "settings";
    view.innerHTML =
      '<h2>课航超星助手用户协议</h2><p>连播、翻页和截图可直接使用。请遵守平台和课程规定，遇到平台验证时按页面提示处理。</p><p>使用 AI 时，课航后台和所选服务商会处理当前题干、选项及必要截图。每道新生成且校验通过的答案扣 1 次。失败和不确定答案不扣，同一题同一批次重试可取回已生成答案。请核对 AI 答案。</p><p><a href="https://kehang.vip/agreement.html" target="_blank" rel="noopener noreferrer">阅读完整用户协议、免责声明与隐私说明 ↗</a></p><p>默认2倍速、静音，并在课程允许辅助的练习中自动使用 AI。免费体验按后台规则开通；不会自动从免费体验切到付费余额。</p><label><input id="kh-consent-ai" type="checkbox">允许 AI 处理练习题干与选项</label><label><input id="kh-consent-check" type="checkbox">我已阅读并同意协议</label><button id="kh-consent-accept" disabled type="button">同意并继续</button> <button id="kh-consent-cancel" type="button" class="secondary">暂不启用</button>';
    view.querySelector("#kh-consent-ai").checked = freeAiConsent();
    const recipient = document.createElement("p");
    recipient.textContent = assistantInfo
      ? "当前AI服务商：" +
        assistantInfo.providerLabel +
        "；仅启用AI时发送题目资料。"
      : "AI由课航后台统一提供，免费次数与服务状态可在「AI与次数」查看。";
    view.querySelector("label").before(recipient);
    view.querySelector("#kh-consent-check").addEventListener("change", (e) => {
      view.querySelector("#kh-consent-accept").disabled = !e.target.checked;
    });
    view.querySelector("#kh-consent-accept").addEventListener("click", () => {
      GM_setValue(
        "kehang-trial-consent-v1",
        view.querySelector("#kh-consent-ai").checked,
      );
      GM_setValue("kehang-simple-consent-v1", true);
      GM_setValue(AGREEMENT_KEY, AGREEMENT_VERSION);
      view.remove();
      done();
    });
    view
      .querySelector("#kh-consent-cancel")
      .addEventListener("click", () => view.remove());
    root.append(view);
  }
  function requireAgreement(root, done) {
    if (agreed()) return true;
    consentView(root, done);
    return false;
  }
  // BEGIN STUDY PLATFORMS
  function recognizeStudyAssessment(location) {
    const { protocol, hostname, pathname, hash } = location;
    if (protocol !== "https:") return null;
    const route = pathname.replace(/\/+$/, "");
    const path = route + (hash.startsWith("#/") ? hash.slice(1) : "");
    if (hostname === "chaoxing.com" || hostname.endsWith(".chaoxing.com")) {
      if (
        /^\/(?:mooc-ans\/|mooc2-ans\/)?exam-ans\/(?:exam|mooc2\/exam)(?:\/|$)/i.test(
          route,
        )
      ) {
        const state =
          /\/(?:review|result|score|testResult|reVersionTestResult)(?:\/|$)/i.test(
            route,
          )
            ? "review"
            : /\/(?:examnotes|exam-list|preview)(?:\/|$)/i.test(route)
              ? "entry"
              : "exam";
        return { id: "chaoxing-assessment", name: "超星学习通", state };
      }
      if (
        /^\/(?:mooc-ans\/|mooc2-ans\/)?mooc2\/work\/(?:dowork|view|review)(?:\/|$)/i.test(
          route,
        )
      ) {
        return {
          id: "chaoxing-assessment",
          name: "超星学习通",
          state: /\/dowork$/i.test(route) ? "exercise" : "review",
        };
      }
    }
    if (hostname === "yuketang.cn" || hostname.endsWith(".yuketang.cn")) {
      if (/^\/v2\/web\/exam\/\d+\/\d+(?:\/|$)/i.test(route)) {
        const state = /\/(?:result|review)(?:\/|$)/i.test(path)
          ? "review"
          : "exam";
        return { id: "yuketang", name: "雨课堂", state };
      }
      if (
        /^\/v2\/web\/(?:cloud\/student\/exercise|exercise)\/\d+\/\d+\/\d+(?:\/|$)/i.test(
          route,
        )
      ) {
        const state = /\/(?:result|review)(?:\/|$)/i.test(path)
          ? "review"
          : "exercise";
        return { id: "yuketang", name: "雨课堂", state };
      }
    }
    if (
      [
        "studentexamcomh5.zhihuishu.com",
        "studyvideoh5.zhihuishu.com",
        "studywisdomh5.zhihuishu.com",
        "wisdom-mooc.zhihuishu.com",
      ].includes(hostname)
    ) {
      if (/^\/stuExamWeb\.html$/i.test(route)) {
        const state =
          /^#\/webExamList\/(?:checkHomework|checkExamination)(?:\/|$)/i.test(
            hash,
          )
            ? "review"
            : /^#\/webExamList\/dohomework(?:\/|$)/i.test(hash)
              ? "exercise"
              : /^#\/webExamList\/doexamination(?:\/|$)/i.test(hash)
                ? "exam"
                : "entry";
        return { id: "zhihuishu-assessment", name: "智慧树", state };
      }
    }
    if (
      hostname === "smartcourseexam.zhihuishu.com" &&
      /^\/ReviewExam(?:\/|$)/i.test(route)
    ) {
      return {
        id: "zhihuishu-assessment",
        name: "智慧树新形态课程",
        state: "entry",
      };
    }
    if (hostname === "hike-teaching-center.polymas.com") {
      if (/\/(?:stu-exam\/answer-exam)(?:\/|$)/i.test(route)) {
        return { id: "polymas", name: "Polymas AI 教学空间", state: "exam" };
      }
      if (
        /^\/stu-hike\/stuHomeworkDo(?:\/|$)|\/stu\/answer-homework(?:\/|$)/i.test(
          route,
        )
      ) {
        return {
          id: "polymas",
          name: "Polymas AI 教学空间",
          state: "exercise",
        };
      }
    }
    if (
      hostname === "examination.xuetangx.com" &&
      /^\/(?:exam\/\d+|subject)(?:\/|$)/i.test(route)
    ) {
      const state = /\/(?:result|review)(?:\/|$)/i.test(path)
        ? "review"
        : "exam";
      return { id: "xuetangx-assessment", name: "学堂在线", state };
    }
    return null;
  }

  function readNativeLiveTask(
    doc,
    { selectedLabel = "", title = "", completeMarker, chapterCompleted } = {},
  ) {
    const exactLabel =
      /^(?:(?:课程|课堂|教学)?直播(?:课|任务|回看|回放)?|课堂回看|课堂回放|课程回放|直播与回放)$/;
    const taskSelector =
      '[data-task-type="live"],[data-task-type="replay"],[data-task-type="live-replay"],' +
      '[data-resource-type="live"],[data-resource-type="replay"],[data-resource-type="live-replay"]';
    const excluded =
      'aside,nav,[role="tablist"],[role="navigation"],[role="dialog"],#coursetree,.catalog,.chapter-list,.chapter-content,.video-list,.source-list';
    const attachmentSelector =
      ".ans-attach-ct,.ans-job,.ans-task," + taskSelector;
    const normalization = (value) =>
      String(value || "")
        .replace(/[\s\u200b-\u200f\ufeff]+/g, "")
        .replace(/^\d{1,3}[.．、]?/, "");
    const visible = (node) =>
      Boolean(
        node?.isConnected &&
          !node.closest('[hidden],[aria-hidden="true"],' + excluded) &&
          node.getClientRects().length &&
          doc.defaultView?.getComputedStyle(node).visibility === "visible",
      );
    const isLivePath = (address) => {
      try {
        const url = new URL(address, doc.URL);
        return (
          url.protocol === "https:" &&
          (url.hostname === "chaoxing.com" ||
            url.hostname.endsWith(".chaoxing.com")) &&
          /^\/ananas\/modules\/(?:live|classreview)(?:\/|$)/i.test(url.pathname)
        );
      } catch {
        return false;
      }
    };
    const currentLiveLabel = exactLabel.test(
      normalization(selectedLabel || title),
    );
    const modulePage = isLivePath(doc.URL);
    const roots = new Set(
      [...doc.querySelectorAll(taskSelector)].filter(visible),
    );
    for (const frame of doc.querySelectorAll(
      'iframe[src*="/ananas/modules/live"],iframe[src*="/ananas/modules/classreview"]',
    )) {
      if (visible(frame) && isLivePath(frame.src))
        roots.add(frame.closest(attachmentSelector) || frame);
    }
    if (
      !roots.size &&
      (currentLiveLabel || modulePage) &&
      !doc.defaultView?.frameElement
    ) {
      const content = [
        ...doc.querySelectorAll("[data-study-content],main,article,.ans-cc"),
      ].find(visible);
      if (content) roots.add(content);
      else if (modulePage && visible(doc.body)) roots.add(doc.body);
    }
    if (!roots.size) return null;

    const wisdomDone =
      /^(?:studyvideoh5|studywisdomh5|wisdom-mooc)\.zhihuishu\.com$/i.test(
        doc.location?.hostname || "",
      )
        ? ',.time_icofinish,.finish-icon,[data-completed="true"]'
        : "";
    const incomplete =
      '.ans-job-unfinished,.ans-job-unfinish,[data-task-status="pending"],[data-task-status="incomplete"]';
    const badges =
      ".ans-job-icon," +
      incomplete +
      ',[data-task-status],[title*="任务点"],[aria-label*="任务点"],[data-live-status],[data-live-state],[role="status"],p,span' +
      wisdomDone;
    const explicitComplete = (marker) =>
      marker.matches(
        '[data-task-status="complete"],[data-task-status="completed"],[data-task-status="finished"],.ans-job-icon.ans-job-finished' +
          wisdomDone,
      ) ||
      [
        marker.getAttribute("title"),
        marker.getAttribute("aria-label"),
        marker.textContent,
      ].some((label) =>
        /^(?:[✓✔√]*任务点[:：]?已完成)[。！!]?$/u.test(normalization(label)),
      );
    const resolveRoot = (root) => {
      const local = (node) =>
        node === root ||
        (visible(node) &&
          (!node.closest(attachmentSelector) ||
            node.closest(attachmentSelector) === root));
      const matching = [root, ...root.querySelectorAll(badges)].filter(local);
      const pending = matching.some(
        (marker) =>
          marker.matches(incomplete) ||
          [
            marker.getAttribute("title"),
            marker.getAttribute("aria-label"),
            marker.textContent,
          ].some((label) =>
            /^(?:任务点[:：]?未完成|任务点|任务未完成)[。！!]?$/u.test(
              normalization(label),
            ),
          ),
      );
      if (
        !pending &&
        matching.some(
          (marker) =>
            explicitComplete(marker) &&
            (!completeMarker || completeMarker(marker)),
        )
      ) {
        return { kind: "live", state: "complete", root };
      }
      const attributes = matching
        .map(
          (node) =>
            node.getAttribute("data-live-status") ||
            node.getAttribute("data-live-state"),
        )
        .filter(Boolean);
      const states = attributes.length
        ? attributes
        : matching.map((node) => normalization(node.textContent));
      const controls = [...root.querySelectorAll('a,button,[role="button"]')]
        .filter(visible)
        .map((node) =>
          normalization(node.textContent || node.getAttribute("aria-label")),
        );
      if (
        states.some((state) =>
          /^(?:scheduled|not-started|直播未开始|直播尚未开始|未开播|待开播)$/i.test(
            state,
          ),
        )
      ) {
        return { kind: "live", state: "scheduled", root };
      }
      if (states.some((state) => /^(?:live|直播中|正在直播)$/i.test(state))) {
        return { kind: "live", state: "active", root };
      }
      if (!pending && chapterCompleted?.())
        return { kind: "live", state: "complete", root };
      const taskType =
        root.getAttribute("data-task-type") ||
        root.getAttribute("data-resource-type");
      if (
        /replay/i.test(taskType || "") ||
        controls.some((text) =>
          /^(?:观看|查看|可)?(?:直播)?(?:回放|回看)$/.test(text),
        ) ||
        states.some((state) =>
          /^(?:replay|可回放|可回看|回放可用|可观看回放|已生成回放)$/i.test(
            state,
          ),
        )
      ) {
        return { kind: "live", state: "replay", root };
      }
      return { kind: "live", state: "waiting", root };
    };
    const tasks = [...roots]
      .filter(
        (root) =>
          visible(root) &&
          ![...roots].some((other) => other !== root && root.contains(other)),
      )
      .map(resolveRoot);
    return tasks.find((task) => task.state !== "complete") || tasks[0] || null;
  }

  function createStudyPlatformAdapter(window) {
    const { document, location } = window;
    if (window.top !== window || location.protocol !== "https:") return null;
    const host = location.hostname;
    const wisdomHosts = [
      "studywisdomh5.zhihuishu.com",
      "wisdom-mooc.zhihuishu.com",
    ];
    const courseProfiles = [
      {
        id: "zhihuishu-shared",
        name: "智慧树共享课",
        hosts: ["studyvideoh5.zhihuishu.com"],
        route: /^\/stuStudy\/?$/i,
        task: ".clearfix.video",
        current: ".current_play",
        done: ".time_icofinish",
      },
      {
        id: "zhihuishu-wisdom",
        name: "智慧树新智慧共享课",
        hosts: wisdomHosts,
        route: /^\/study\/index\/?$/i,
        task: ".chapter-content .chapter-item",
        children: ".chapter-content-second",
        current: ".current",
        done: ".finish-icon",
      },
    ];
    const studyProfile = (url) =>
      courseProfiles.find(
        (profile) =>
          profile.hosts.includes(host) && profile.route.test(url.pathname),
      );
    const rainHost = host === "yuketang.cn" || host.endsWith(".yuketang.cn");
    const polymasHost = host === "hike-teaching-center.polymas.com";
    const wisdomHost = courseProfiles.some((profile) =>
      profile.hosts.includes(host),
    );
    const initialAssessment = recognizeStudyAssessment(location);
    if (!rainHost && !polymasHost && !wisdomHost && !initialAssessment)
      return null;

    const rainStudy =
      /^(?:\/v2\/web\/(?:studentLog|lms|xcloud\/video-student)\/\d+(?:\/|$)|\/pro\/lms\/[^/]+\/studycontent(?:\/|$))/i;
    const polymasStudy =
      /^(?:\/tools-hike\/studentStudyResource(?:\/|$)|\/stu-hike\/agent-course-hike\/|\/stu-hike\/agent-course-full\/[^/]+\/stu\/(?:course-home|study)(?:\/|$))/i;
    const visible = (element) =>
      Boolean(
        element &&
          element.isConnected &&
          !element.closest('[hidden],[aria-hidden="true"]') &&
          element.getClientRects().length &&
          window.getComputedStyle(element).visibility === "visible",
      );
    const disabled = (element) =>
      Boolean(
        element?.closest(
          '[inert],:disabled,[aria-disabled="true"],.locked,.disabled,.is-disabled',
        ),
      );
    const cleanText = (value) =>
      String(value || "")
        .replace(/\s+/g, " ")
        .trim();
    const mediaElements = () =>
      Array.from(document.querySelectorAll("video,audio")).filter(
        (element) =>
          visible(element) &&
          (element.currentSrc ||
            element.getAttribute("src") ||
            element.querySelector("source[src]") ||
            element.srcObject),
      );
    const blocker =
      '#playTopic-dialog,.yidun_popup,.ai-test-question-wrapper,.ai-class-exercise-dialog,.masterylevel-body,[role="alertdialog"]';
    const documentResource =
      'iframe[src*=".pdf"],object[type="application/pdf"],[data-resource-type="ppt"],[data-resource-type="document"]';
    const pageTitle = () =>
      cleanText(
        document.querySelector("h1,main h2,[data-course-title]")?.textContent ||
          document.title,
      );
    const selectedResourceTitle = (row) =>
      cleanText(
        row.getAttribute("data-title") ||
          row.getAttribute("title") ||
          row.querySelector(
            ".common-text,.file-name,.video-name,.section-name,.title-box,[data-task-title]",
          )?.textContent,
      );
    const completionAttributes =
      '[data-completed="true"],[aria-label="已完成"],[title="已完成"]';

    let routeFingerprint = "";
    let routeRevision = 0;
    function routeIdentity() {
      return (
        location.pathname +
        location.search +
        (location.hash.startsWith("#/") ? location.hash : "")
      );
    }

    function read() {
      const identity = routeIdentity();
      if (identity !== routeFingerprint) {
        routeFingerprint = identity;
        routeRevision++;
      }
      const profile = studyProfile(location);
      const result = {
        key: "route:" + routeRevision,
        title: pageTitle(),
        kind: "unknown",
        state: "loading",
        media: null,
        next: null,
        nextKey: null,
      };
      const assessment = recognizeStudyAssessment(location);
      if (assessment)
        return {
          ...result,
          kind: "assessment",
          assessmentState: assessment.state,
          state: "blocked",
        };
      if (Array.from(document.querySelectorAll(blocker)).some(visible)) {
        return { ...result, kind: "assessment", state: "blocked" };
      }
      const coursePage =
        profile ||
        (rainHost && rainStudy.test(location.pathname)) ||
        (polymasHost && polymasStudy.test(location.pathname));
      if (coursePage && !profile) {
        const live = readNativeLiveTask(document, { title: result.title });
        if (live)
          return {
            ...result,
            kind: live.kind,
            liveState: live.state,
            state: live.state === "complete" ? "complete" : "blocked",
          };
      }
      if (!profile) {
        if (!coursePage) {
          return { ...result, state: "blocked" };
        }
        const players = mediaElements();
        if (players.length === 1)
          return {
            ...result,
            kind: "media",
            state: "active",
            media: players[0],
          };
        return Array.from(document.querySelectorAll(documentResource)).some(
          visible,
        )
          ? { ...result, kind: "document", state: "active" }
          : result;
      }

      const rows = Array.from(document.querySelectorAll(profile.task)).flatMap(
        (row) => {
          const children =
            profile.children &&
            Array.from(row.querySelectorAll(profile.children));
          return children?.length ? children : [row];
        },
      );
      const selected = rows.filter(
        (row) =>
          visible(row) &&
          (row.matches(profile.current) ||
            Array.from(row.querySelectorAll(profile.current)).some(visible)),
      );
      if (selected.length !== 1) return result;
      const row = selected[0];
      const index = rows.indexOf(row);
      const title = selectedResourceTitle(row);
      const rowKey = (task, position) =>
        result.key +
        ":" +
        (task.getAttribute("data-video-id") ||
          task.getAttribute("data-lesson-id") ||
          task.getAttribute("data-id") ||
          task.id ||
          selectedResourceTitle(task) ||
          (profile.children && !task.matches(profile.children)
            ? ""
            : "task:" + position));
      const key = rowKey(row, index);
      const type = (task) => {
        const label = selectedResourceTitle(task);
        const kind = cleanText(
          task.getAttribute("data-resource-type") ||
            task.getAttribute("data-type"),
        );
        if (
          /^(?:exam|exercise|homework|quiz)$/i.test(kind) ||
          /^(?:(?:章节|单元|课后|随堂|在线|期末)?(?:测试|测验|考试|练习|作业)|答题)(?:$|[：:（(])/u.test(
            label,
          )
        )
          return "assessment";
        if (
          /^(?:live|replay|live-replay)$/i.test(kind) ||
          /^(?:课程|课堂|教学)?直播(?:课|任务|回放|回看)?$|^课堂回看$/.test(
            label,
          )
        )
          return "live";
        if (
          /^(?:document|pdf|ppt|text|reading|doc|docx)$/i.test(kind) ||
          /\.(?:pdf|pptx?|docx?|txt)$/i.test(label)
        )
          return "document";
        if (kind && !/^(?:video|audio)$/i.test(kind)) return "unknown";
        if (
          task.matches(".clearfix.video,.chapter-content-second") ||
          /^(?:video|audio)$/i.test(kind)
        )
          return "media";
        return "unknown";
      };

      const live = readNativeLiveTask(document, { title: result.title });
      const kind = live ? "live" : type(row);
      if (kind === "assessment")
        return {
          ...result,
          key,
          title: title || result.title,
          kind,
          state: "blocked",
        };
      if (disabled(row))
        return {
          ...result,
          key,
          title: title || result.title,
          kind,
          state: "blocked",
        };
      const taskDone = (candidate) =>
        candidate.matches(profile.done + "," + completionAttributes) ||
        Array.from(
          candidate.querySelectorAll(profile.done + "," + completionAttributes),
        ).some(visible);
      const complete =
        kind === "live"
          ? (!live || live.state === "complete") && taskDone(row)
          : kind !== "unknown" && taskDone(row);
      const players = kind === "media" && !complete ? mediaElements() : [];
      const media = players.length === 1 ? players[0] : null;
      const position = rows[index + 1];
      let next = null;
      let nextKey = null;
      if (
        complete &&
        position &&
        ["media", "document"].includes(type(position)) &&
        visible(position) &&
        !disabled(position)
      ) {
        const control =
          position.querySelector(
            '.common-text,.file-name,.title-box,button,a,[role="button"]',
          ) || position;
        const expectedKey = rowKey(position, index + 1);
        if (
          typeof control.click === "function" &&
          visible(control) &&
          !disabled(control) &&
          expectedKey !== key
        ) {
          const href =
            control.matches("a[href]") && control.getAttribute("href");
          let accepted = true;
          if (href && !href.startsWith("#")) {
            try {
              const target = new URL(href, location.href);
              accepted =
                target.origin === location.origin &&
                profile.route.test(target.pathname);
            } catch {
              accepted = false;
            }
          }
          if (accepted) {
            next = control;
            nextKey = expectedKey;
          }
        }
      }
      return {
        ...result,
        key,
        title: title || result.title,
        kind,
        liveState:
          kind === "live"
            ? complete
              ? "complete"
              : live?.state || "waiting"
            : undefined,
        state: complete
          ? "complete"
          : kind === "live"
            ? "blocked"
            : media || kind === "document"
              ? "active"
              : "loading",
        media,
        next,
        nextKey,
      };
    }

    function observe(callback) {
      let scheduled;
      let href = routeIdentity();
      const schedule = () => {
        if (scheduled !== undefined) return;
        scheduled = window.setTimeout(() => {
          scheduled = undefined;
          callback();
        }, 40);
      };
      const relevant = courseProfiles
        .map((profile) => profile.task)
        .concat(
          blocker,
          documentResource,
          "video,audio,source,[data-live-status],[data-live-state],[data-task-status],[data-task-type],.ans-job-icon",
        )
        .join(",");
      const containsRelevant = (node) =>
        node.nodeType === 1 &&
        (node.matches(relevant) || node.querySelector(relevant));
      const observer = new window.MutationObserver((records) => {
        if (
          records.some((record) => {
            if (
              (record.target.closest
                ? record.target
                : record.target.parentElement
              )?.closest?.(relevant)
            )
              return true;
            if (record.type === "characterData") return false;
            if (record.type === "attributes")
              return containsRelevant(record.target);
            return (
              Array.from(record.addedNodes).some(containsRelevant) ||
              Array.from(record.removedNodes).some(containsRelevant)
            );
          })
        )
          schedule();
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
        attributeFilter: [
          "aria-disabled",
          "aria-hidden",
          "aria-label",
          "class",
          "data-completed",
          "data-resource-type",
          "data-live-status",
          "data-live-state",
          "data-task-status",
          "data-task-type",
          "disabled",
          "hidden",
          "src",
          "style",
          "title",
        ],
      });
      const routePoll = window.setInterval(() => {
        const current = routeIdentity();
        if (current === href) return;
        href = current;
        schedule();
      }, 500);
      const mediaEvents = [
        "loadedmetadata",
        "canplay",
        "playing",
        "pause",
        "ended",
      ];
      for (const event of mediaEvents)
        document.addEventListener(event, schedule, true);
      window.addEventListener("popstate", schedule);
      window.addEventListener("hashchange", schedule);
      return () => {
        observer.disconnect();
        window.clearTimeout(scheduled);
        window.clearInterval(routePoll);
        for (const event of mediaEvents)
          document.removeEventListener(event, schedule, true);
        window.removeEventListener("popstate", schedule);
        window.removeEventListener("hashchange", schedule);
      };
    }

    const profile = courseProfiles.find((candidate) =>
      candidate.hosts.includes(host),
    );
    return {
      id:
        initialAssessment?.id ||
        profile?.id ||
        (rainHost ? "yuketang" : polymasHost ? "polymas" : "zhihuishu"),
      name:
        initialAssessment?.name ||
        profile?.name ||
        (rainHost ? "雨课堂" : polymasHost ? "Polymas AI 教学空间" : "智慧树"),
      get autoplay() {
        return Boolean(
          studyProfile(location) && !recognizeStudyAssessment(location),
        );
      },
      read,
      observe,
    };
  }
  // Local, read-only question bank review. Answers use option text instead of letters.
  const reviewBankStorageKey = "kehang-review-banks-v1";
  const reviewOnlineStorageKey = "kehang-review-online-v1";

  async function readStudyReviewSources() {
    const settings = {
      bank: null,
      onlineEnabled: false,
      sharedBankEnabled: false,
      bankUnavailable: false,
    };
    async function read(key, fallback) {
      if (managerStorage) await managerStorage.refresh(key);
      return GM_getValue(key, fallback);
    }
    const [storedBank, selectedSources] = await Promise.allSettled([
      read(reviewBankStorageKey, ""),
      read(reviewOnlineStorageKey, []),
    ]);
    if (
      selectedSources.status === "fulfilled" &&
      Array.isArray(selectedSources.value)
    ) {
      settings.onlineEnabled = selectedSources.value.includes("icodef");
      settings.sharedBankEnabled = selectedSources.value.includes("kehang");
    }
    try {
      if (storedBank.status === "rejected") throw storedBank.reason;
      if (storedBank.value) settings.bank = parseReviewBank(storedBank.value);
    } catch {
      settings.bankUnavailable = true;
    }
    return settings;
  }

  function reviewBankText(value, maximum, name, optional = false) {
    if (optional && (value == null || value === "")) return "";
    if (typeof value !== "string" || value.length > maximum) {
      throw new Error(name + "必须为长度合适的文字。");
    }
    const text = value.normalize("NFC").replace(/\s+/gu, " ").trim();
    if (!text && !optional) throw new Error(name + "不能为空。");
    return text;
  }

  function normalizeReviewQuestion(question, query = false) {
    if (!question || typeof question !== "object")
      throw new Error("题目必须为对象。");
    const kind = question.kind;
    if (!["single", "multiple", "judge", "fill"].includes(kind))
      throw new Error("题型不支持。");
    const stem = reviewBankText(question.stem, 16000, "题干");
    // Composite questions carry material and child identity in context. Require an exact match.
    const context = reviewBankText(question.context, 16000, "题目上下文", true);
    if (kind === "fill") {
      if (
        !Number.isInteger(question.blankCount) ||
        question.blankCount < 1 ||
        question.blankCount > 16
      ) {
        throw new Error("填空题需要 1 至 16 个空的明确数量。");
      }
      return {
        kind,
        stem,
        context,
        options: [],
        blankCount: question.blankCount,
        keys: new Map(),
      };
    }
    const options = question.options;
    const minimum = 2;
    const maximum = kind === "judge" ? 2 : 16;
    if (
      !Array.isArray(options) ||
      options.length < minimum ||
      options.length > maximum
    ) {
      throw new Error("选项数量不符合题型要求。");
    }
    const texts = [];
    const keys = new Map();
    const knownKeys = new Set();
    for (const option of options) {
      const text = reviewBankText(
        query && typeof option === "object" && option
          ? option.content || option.text
          : option,
        4000,
        "选项正文",
      );
      if (texts.includes(text))
        throw new Error("选项正文重复，无法唯一对应答案。");
      const key =
        query && typeof option === "object" && option
          ? reviewBankText(option.key, 32, "选项标识", true)
          : "";
      if (key && knownKeys.has(key)) throw new Error("选项标识重复。");
      if (key) knownKeys.add(key);
      texts.push(text);
      keys.set(text, key);
    }
    return { kind, stem, context, options: texts, blankCount: 0, keys };
  }

  function reviewQuestionFingerprint(question) {
    return JSON.stringify([
      question.kind,
      question.stem,
      question.context,
      [...question.options].sort(),
      question.blankCount,
    ]);
  }

  function normalizeReviewAnswer(answer, question) {
    if (!Array.isArray(answer) || answer.length > 16)
      throw new Error("答案必须是文字数组。");
    const values = answer.map((value) => reviewBankText(value, 4000, "答案"));
    if (question.kind === "fill") {
      if (values.length !== question.blankCount)
        throw new Error("填空题答案数量与空位数不一致。");
      return values;
    }
    if (
      question.kind === "multiple" ? values.length < 2 : values.length !== 1
    ) {
      throw new Error("答案数量不符合题型要求。");
    }
    if (
      new Set(values).size !== values.length ||
      values.some((value) => !question.options.includes(value))
    ) {
      throw new Error("答案不能唯一对应选项正文。");
    }
    return values.sort();
  }

  function parseReviewBank(jsonText) {
    const limit = 2 * 1024 * 1024;
    if (typeof jsonText !== "string" || jsonText.length > limit) {
      throw new Error("题库文件请使用不超过 2 MiB 字符数的 JSON 文本。");
    }
    let data;
    try {
      data = JSON.parse(jsonText.replace(/^\uFEFF/, ""));
    } catch {
      throw new Error("题库文件 JSON 格式错误。");
    }
    if (
      data?.version !== 1 ||
      !Array.isArray(data.sources) ||
      data.sources.length === 0 ||
      data.sources.length > 20
    ) {
      throw new Error(
        "题库格式需要 version 为 1，sources 包含 1 至 20 个来源。",
      );
    }
    const sources = [];
    let count = 0;
    for (
      let sourceIndex = 0;
      sourceIndex < data.sources.length;
      sourceIndex++
    ) {
      const source = data.sources[sourceIndex];
      const name = reviewBankText(source?.name, 120, "来源名称");
      const original = reviewBankText(
        source?.provenance,
        120,
        "原始来源",
      ).toLowerCase();
      const provenance =
        /^(?:icodef|(?:https:\/\/)?cx\.icodef\.com\/?|codfrm\/cxmooc-tools)$/.test(
          original,
        )
          ? "icodef"
          : /^(?:wanneng|万能(?:免费库)?|(?:https:\/\/)?(?:tiku168\.net|lyck6\.cn)\/?)$/.test(
                original,
              )
            ? "wanneng"
            : original;
      if (
        !Array.isArray(source.questions) ||
        source.questions.length === 0 ||
        (count += source.questions.length) > 3000
      ) {
        throw new Error("来源需要题目，合计最多 3000 题。");
      }
      const questions = [];
      for (let index = 0; index < source.questions.length; index++) {
        const question = source.questions[index];
        try {
          const normalized = normalizeReviewQuestion(question);
          const answer = normalizeReviewAnswer(question.answer, normalized);
          const { keys, ...fields } = normalized;
          questions.push({ ...fields, answer });
        } catch (error) {
          throw new Error(
            "第 " +
              (sourceIndex + 1) +
              " 个来源，第 " +
              (index + 1) +
              " 题。" +
              error.message,
          );
        }
      }
      sources.push({
        name,
        provenance,
        questions,
        enabled: source.enabled !== false,
      });
    }
    return { version: 1, sources };
  }

  function mergeReviewBanks(banks) {
    if (!Array.isArray(banks) || !banks.length)
      throw new Error("请选择至少一个题库。");
    // Revalidate the resulting bank and its total limits before storing it.
    return parseReviewBank(
      JSON.stringify({
        version: 1,
        sources: banks.flatMap((bank) => bank.sources),
      }),
    );
  }

  const reviewBankIndexes = new WeakMap();

  function lookupReviewSuggestions(bank, question, onlineSources = []) {
    const unknown = { state: "unknown", matchedSources: 0, candidates: [] };
    let query;
    try {
      query = normalizeReviewQuestion(question, true);
    } catch {
      return unknown;
    }

    let index = bank && reviewBankIndexes.get(bank);
    if (Array.isArray(bank?.sources) && !index) {
      index = new Map();
      for (const source of bank.sources) {
        if (source.enabled === false) continue;
        for (const entry of source.questions) {
          const key = reviewQuestionFingerprint(entry);
          if (!index.has(key)) index.set(key, new Map());
          const groups = index.get(key);
          if (!groups.has(source.provenance))
            groups.set(source.provenance, {
              names: new Set(),
              answers: new Map(),
            });
          const group = groups.get(source.provenance);
          group.names.add(source.name);
          group.answers.set(JSON.stringify(entry.answer), entry.answer);
        }
      }
      reviewBankIndexes.set(bank, index);
    }
    const groups = new Map(index?.get(reviewQuestionFingerprint(query)));
    for (const source of onlineSources) {
      if (!source.answers.length) continue;
      // A mirror and a local copy of its original question bank share one vote.
      const provenance = source.repository || source.provenance;
      const cached = groups.get(provenance);
      const names = new Set(cached?.names);
      const answers = new Map(cached?.answers);
      names.add(source.name);
      for (const answer of source.answers)
        answers.set(JSON.stringify(answer), answer);
      groups.set(provenance, { names, answers });
    }
    if (!groups.size) return unknown;
    const votes = new Map();
    for (const { names, answers } of groups.values()) {
      // Copies of one original source contribute one vote. Contradictory copies contribute none.
      const disputed = answers.size !== 1;
      for (const [signature, answer] of answers) {
        if (!votes.has(signature)) {
          const keys =
            query.kind === "fill"
              ? []
              : answer.map((text) => query.keys.get(text));
          votes.set(signature, {
            answer: [...answer],
            sources: [],
            disputedSources: [],
            votes: 0,
            keys: keys.every(Boolean) ? keys : [],
          });
        }
        const vote = votes.get(signature);
        const label = [...names].join(" / ");
        if (disputed) {
          vote.disputedSources.push(label);
        } else {
          vote.sources.push(label);
          vote.votes++;
        }
      }
    }
    const candidates = [...votes.values()].sort(
      (left, right) => right.votes - left.votes,
    );
    const leader = candidates[0];
    const state = !leader
      ? "conflict"
      : leader.votes >= 2 && leader.votes * 2 > groups.size
        ? "consensus"
        : groups.size === 1 && leader.votes === 1
          ? "single"
          : "conflict";
    return { state, matchedSources: groups.size, candidates };
  }
  const icodefReviewUrl = "https://cx.icodef.com/v2/answer?platform=cx";
  const icodefReviewTypes = { single: 1, multiple: 2, judge: 3, fill: 4 };
  const kehangReviewUrl = "https://auth.kehang.vip/index.php?route=bank/lookup";
  const kehangReviewByteLimit = 60 * 1024;

  function requestKehangReview(questions) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: kehangReviewUrl,
        data: JSON.stringify({ questions }),
        anonymous: true,
        redirect: "error",
        timeout: 5000,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        onload(response) {
          if (response.status !== 200) {
            const messages = {
              404: "题库服务暂未开放。",
              429: "查询太频繁，请稍后重试。",
              503: "题库服务暂不可用，请稍后重试。",
            };
            reject(
              new Error(
                messages[response.status] ||
                  "查询失败（HTTP " + (Number(response.status) || 0) + "）。",
              ),
            );
            return;
          }
          try {
            if (
              typeof response.responseText !== "string" ||
              response.responseText.length > 1000000
            )
              throw new Error();
            const data = JSON.parse(response.responseText);
            if (
              !Array.isArray(data.results) ||
              data.results.length !== questions.length ||
              data.results.some((result) => !Array.isArray(result?.sources))
            )
              throw new Error();
            resolve(data.results);
          } catch {
            reject(new Error("返回格式无法识别。"));
          }
        },
        onerror() {
          reject(new Error("暂时无法连接。"));
        },
        ontimeout() {
          reject(new Error("查询超时。"));
        },
        onabort() {
          reject(new Error("查询已取消。"));
        },
      });
    });
  }

  function kehangReviewSources(result, query) {
    const sources = [];
    for (const source of result.sources) {
      if (
        typeof source?.id !== "string" ||
        !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(source.id) ||
        !Array.isArray(source.answers)
      )
        continue;
      const answers = source.answers.flatMap((answer) => {
        try {
          return [normalizeReviewAnswer(answer, query)];
        } catch {
          return [];
        }
      });
      if (!answers.length) continue;
      try {
        const name = reviewBankText(source.name, 120, "来源名称");
        const attribution = reviewBankText(
          source.attribution,
          300,
          "署名",
          true,
        );
        const license = reviewBankText(source.license, 80, "内容许可", true);
        const repository =
          typeof source.url === "string" &&
          /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/i.test(source.url)
            ? source.url.toLowerCase().replace(/\/$/, "")
            : "";
        sources.push({
          name: "课航共享题库 · " + name,
          provenance: "kehang:" + source.id.toLowerCase(),
          repository,
          answers,
          credit: [attribution || name, license].filter(Boolean).join(" · "),
        });
      } catch {
        /* Skip a malformed source without dropping valid answers. */
      }
    }
    return sources;
  }

  async function queryKehangReviewBatch(questions, assertCurrent = () => {}) {
    const results = questions.map(() => []);
    const emptyBodySize = '{"questions":[]}'.length;
    let batch = [];
    let size = emptyBodySize;
    let error = "";

    async function flush() {
      if (!batch.length) return true;
      assertCurrent();
      let response;
      try {
        response = await requestKehangReview(
          batch.map((entry) => entry.question),
        );
      } catch (failure) {
        error = failure.message || "查询失败。";
      }
      assertCurrent();
      if (!response) return false;
      for (const [index, entry] of batch.entries())
        results[entry.index] = kehangReviewSources(
          response[index],
          entry.question,
        );
      batch = [];
      size = emptyBodySize;
      return true;
    }

    for (const [index, item] of questions.entries()) {
      let question;
      try {
        const { keys, ...normalized } = normalizeReviewQuestion(item, true);
        question = normalized;
      } catch {
        continue;
      }
      const questionSize = new Blob([JSON.stringify(question)]).size;
      if (questionSize + emptyBodySize > kehangReviewByteLimit) {
        error = "部分题目的内容过长，请使用本地题库或手动复习。";
        continue;
      }
      if (
        (batch.length === 32 ||
          size + questionSize + 1 > kehangReviewByteLimit) &&
        !(await flush())
      )
        return { results, error };
      batch.push({ question, index });
      size += questionSize + (batch.length > 1 ? 1 : 0);
    }
    await flush();
    return { results, error };
  }

  function requestIcodefReview(data) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: icodefReviewUrl,
        data,
        anonymous: true,
        redirect: "error",
        timeout: 5000,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        onload(response) {
          if (response.status !== 200) {
            const messages = {
              401: "来源要求身份验证。",
              403: "来源拒绝访问。",
              429: "来源限制查询频率，请稍后再试。",
            };
            reject(
              new Error(
                messages[response.status] ||
                  "查询失败（HTTP " + (Number(response.status) || 0) + "）。",
              ),
            );
            return;
          }
          try {
            if (
              typeof response.responseText !== "string" ||
              response.responseText.length > 250000
            )
              throw new Error();
            resolve(JSON.parse(response.responseText));
          } catch {
            reject(new Error("返回格式无法识别。"));
          }
        },
        onerror() {
          reject(new Error("暂时无法连接。"));
        },
        ontimeout() {
          reject(new Error("查询超时。"));
        },
        onabort() {
          reject(new Error("查询已取消。"));
        },
      });
    });
  }

  async function queryIcodefReview(question) {
    const query = normalizeReviewQuestion(question, true);
    if (query.context) throw new Error("含材料的题目请查询本地题库。");
    const type = icodefReviewTypes[query.kind];
    const form = new URLSearchParams({
      info: "{}",
      "topic[0]": query.stem,
      "type[0]": String(type),
    });
    const data = await requestIcodefReview(form.toString());
    if (!Array.isArray(data)) throw new Error("返回格式无法识别。");
    const result = data.find((entry) => entry?.index === 0)?.result;
    if (result != null && !Array.isArray(result))
      throw new Error("返回格式无法识别。");
    const answers = [];
    for (const item of result || []) {
      if (
        item?.type !== type ||
        !Array.isArray(item.correct) ||
        typeof item.topic !== "string"
      )
        continue;
      try {
        if (reviewBankText(item.topic, 16000, "题干") !== query.stem) continue;
        answers.push(
          normalizeReviewAnswer(
            item.correct.map((option) => option?.content),
            query,
          ),
        );
      } catch {
        /* The returned stem, choices or blank count did not match. */
      }
    }
    return { name: "icodef", provenance: "icodef", answers };
  }
  function openStudyReview(root) {
    if (root.querySelector("#kh-review-library")) return;
    const panel = document.createElement("section");
    panel.id = "kh-review-library";
    panel.className = "settings";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-labelledby", "review-title");
    const opener = root.activeElement;
    panel.innerHTML = `
      <style>
        #kh-review-library{display:grid;gap:10px}
        #kh-review-library h2,#kh-review-library p{margin:0}
        #kh-review-library label{display:grid;gap:3px}
        #kh-review-library label[hidden]{display:none}
        #kh-review-library textarea,#kh-review-library select,#kh-review-library input{box-sizing:border-box;width:100%;font:inherit}
        #kh-review-library textarea{padding:6px 8px;border:1px solid #aabfb6;border-radius:7px;resize:vertical}
        #kh-review-library output{display:block;white-space:pre-wrap;overflow-wrap:anywhere;padding:8px;border:1px solid #dbe7e4;border-radius:8px}
        #kh-review-library output:empty{display:none}
        #kh-review-library details[open] > * + *{margin-top:8px}
        #kh-review-library .review-inline{display:flex;align-items:center;gap:6px}
        #kh-review-library input[type="checkbox"]{width:auto;min-height:0;padding:0}
        #review-source-list{display:grid;gap:6px}
        #review-source-list .source-row{display:flex;align-items:center;gap:8px;border-bottom:1px solid #dbe7e4;padding:4px 0}
        #review-source-list .source-row label{display:flex;align-items:center;flex:1;overflow-wrap:anywhere}
      </style>
      <h2 id="review-title" tabindex="-1">复习题库</h2>
      <label>题型<select id="review-kind"><option value="single">单选</option><option value="multiple">多选</option><option value="judge">判断</option><option value="fill">填空</option></select></label>
      <label>题干<textarea rows="2" id="review-stem"></textarea></label>
      <label id="review-options-field">选项正文（每行一项）<textarea rows="3" id="review-options"></textarea></label>
      <label id="review-count-field" hidden>空位数<input type="number" id="review-count" min="1" max="16" value="1"></label>
      <details>
        <summary>添加题目材料</summary>
        <label>材料<textarea rows="2" id="review-context"></textarea></label>
      </details>
      <label class="review-inline"><input type="checkbox" id="review-kehang" aria-describedby="review-kehang-hint">查询课航共享题库（免费）</label>
      <p id="review-kehang-hint" class="hint">启用后，复习和允许辅助的练习可将未解决题目的题干、选项和题目材料发送给课航服务器。</p>
      <label class="review-inline"><input type="checkbox" id="review-icodef" aria-describedby="review-icodef-hint">查询在线题库 icodef</label>
      <p id="review-icodef-hint" class="hint">复习查询和允许辅助的练习查询可向 icodef 发送题干和题型。</p>
      <label class="review-inline"><input type="checkbox" id="review-ai">缺少答案时发送题目给课航 AI（按题计次）</label>
      <div class="actions"><button id="review-search" type="button">查询</button><button id="review-close" type="button" class="secondary">关闭</button></div>
      <output id="review-result" aria-live="polite"></output>
      <details id="review-local-sources">
        <summary>本地题库管理</summary>
        <label>导入 JSON 题库<input type="file" id="review-file" accept=".json,application/json"></label>
        <div><button id="review-example" type="button">下载格式示例</button><button id="review-clear" type="button" class="secondary">清空本地题库</button></div>
        <p id="review-bank-state" role="status"></p>
        <div id="review-source-list" aria-label="本地题库来源"></div>
      </details>
      <details id="review-online-sources">
        <summary>测试在线接口</summary>
        <button id="review-online-test" type="button" class="secondary">用示例题测试 icodef</button>
        <p class="hint" id="review-online-note" role="status"></p>
      </details>`;
    root.append(panel);
    const get = (id) => panel.querySelector("#" + id);
    get("review-ai").checked = freeAiConsent();
    const onlineOption = get("review-icodef");
    const sharedOption = get("review-kehang");
    const onlineNote = get("review-online-note");
    let bank = null;
    let busy = false;
    const setBusy = (value) => {
      busy = value;
      for (const control of panel.querySelectorAll(
        "input,select,textarea,#review-clear,#review-search,#review-online-test,#review-source-list button",
      ))
        control.disabled = value;
    };
    const renderSources = () => {
      const sources = bank?.sources || [];
      const list = get("review-source-list");
      list.replaceChildren();
      const active = sources.filter((source) => source.enabled !== false);
      get("review-bank-state").textContent = sources.length
        ? "已导入 " +
          sources.length +
          " 个来源，启用 " +
          active.length +
          " 个，共 " +
          active.reduce((sum, source) => sum + source.questions.length, 0) +
          " 题。"
        : "尚未导入题库。";
      for (const [index, source] of sources.entries()) {
        const row = document.createElement("div");
        row.className = "source-row";
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = source.enabled !== false;
        label.append(
          checkbox,
          document.createTextNode(
            source.name + "（" + source.questions.length + " 题）",
          ),
        );
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "secondary";
        remove.textContent = "移除";
        const change = async (nextSources) => {
          if (busy) return;
          setBusy(true);
          try {
            await saveBank(
              nextSources.length ? { version: 1, sources: nextSources } : null,
            );
            get("review-result").textContent = "";
          } catch (error) {
            renderSources();
            get("review-bank-state").textContent =
              "题库更新失败。" + (error.message || "请重试。");
          } finally {
            setBusy(false);
          }
        };
        checkbox.onchange = () =>
          change(
            sources.map((entry, i) =>
              i === index ? { ...entry, enabled: checkbox.checked } : entry,
            ),
          );
        remove.onclick = () => change(sources.filter((_, i) => i !== index));
        row.append(label, remove);
        list.append(row);
      }
    };
    const saveBank = async (next) => {
      await GM_setValue(reviewBankStorageKey, next ? JSON.stringify(next) : "");
      bank = next;
      renderSources();
    };
    const updateState = async () => {
      setBusy(true);
      try {
        const sources = await readStudyReviewSources();
        onlineOption.checked = sources.onlineEnabled;
        sharedOption.checked = sources.sharedBankEnabled;
        bank = sources.bank;
        renderSources();
        if (sources.bankUnavailable)
          get("review-bank-state").textContent =
            "本地题库读取失败，请重新导入。";
      } finally {
        setBusy(false);
      }
    };
    const saveOnlineSources = async (event) => {
      const changed = event.currentTarget;
      if (changed === sharedOption && changed.checked && !agreed()) {
        changed.checked = false;
        get("review-result").textContent =
          "请先阅读并同意用户协议，再启用课航共享题库。";
        return;
      }
      setBusy(true);
      try {
        const sources = [];
        if (onlineOption.checked) sources.push("icodef");
        if (sharedOption.checked) sources.push("kehang");
        await GM_setValue(reviewOnlineStorageKey, sources);
        get("review-result").textContent = "";
      } catch {
        changed.checked = !changed.checked;
        get("review-result").textContent = "在线来源设置保存失败，请重试。";
      } finally {
        setBusy(false);
      }
    };
    onlineOption.onchange = saveOnlineSources;
    sharedOption.onchange = saveOnlineSources;
    get("review-online-test").onclick = async () => {
      if (busy || recognizeStudyAssessment(location)) return;
      const sample = {
        kind: "single",
        stem: "一加一等于几？",
        options: ["1", "2", "3", "4"],
      };
      setBusy(true);
      onlineNote.textContent = "正在测试 icodef…";
      try {
        const source = await queryIcodefReview(sample);
        const answers = new Set(source.answers.map((answer) => answer[0]));
        onlineNote.textContent =
          answers.size === 1 && answers.has("2")
            ? "测试通过 · 示例答案 2"
            : "接口已响应，示例题未返回预期答案。";
      } catch (error) {
        onlineNote.textContent = error.message || "测试失败。";
      } finally {
        setBusy(false);
      }
    };
    const kindControl = get("review-kind");
    const fields = () => {
      const isFill = kindControl.value === "fill";
      get("review-options-field").hidden = isFill;
      get("review-count-field").hidden = !isFill;
    };
    kindControl.addEventListener("change", fields);
    fields();
    get("review-file").addEventListener("change", async (event) => {
      const file = event.currentTarget.files?.[0];
      if (!file || busy) return;
      setBusy(true);
      try {
        if (file.size > 2000000)
          throw new Error("题库文件太大，请拆为小于 2 MB 的文件");
        const raw = await file.text();
        const imported = parseReviewBank(raw);
        const merged = mergeReviewBanks([...(bank ? [bank] : []), imported]);
        await saveBank(merged);
        get("review-result").textContent = "";
      } catch (error) {
        get("review-bank-state").textContent =
          "导入失败。" + (error.message || "请核对 JSON 格式");
      } finally {
        get("review-file").value = "";
        setBusy(false);
      }
    });
    get("review-clear").onclick = async () => {
      if (busy) return;
      setBusy(true);
      try {
        await saveBank(null);
        get("review-bank-state").textContent = "已清空本地题库。";
        get("review-result").textContent = "";
      } catch (error) {
        get("review-bank-state").textContent =
          "题库清空失败。" + (error.message || "请重试。");
      } finally {
        setBusy(false);
      }
    };
    get("review-example").onclick = () => {
      const example = {
        version: 1,
        sources: [
          {
            name: "示例复习资料",
            provenance: "自编示例",
            questions: [
              {
                kind: "single",
                stem: "2 + 2 等于多少？",
                options: ["2", "4"],
                answer: ["4"],
              },
            ],
          },
        ],
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(example, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "课航-复习题库示例.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    get("review-search").onclick = async () => {
      if (busy) return;
      const output = get("review-result");
      if (recognizeStudyAssessment(location)) {
        output.textContent = "请在学习或复习页面使用题库。";
        return;
      }
      const stem = get("review-stem").value.trim();
      if (!stem) {
        output.textContent = "请输入题干。";
        return;
      }
      const kind = kindControl.value;
      const options = get("review-options")
        .value.split(/\r?\n/)
        .map((value) => value.trim())
        .filter(Boolean);
      const question = {
        kind,
        stem,
        context: get("review-context").value.trim(),
        options,
        blankCount:
          kind === "fill" ? Number(get("review-count").value) : undefined,
      };
      try {
        normalizeReviewQuestion(question, true);
      } catch (error) {
        output.textContent = error.message;
        return;
      }
      setBusy(true);
      try {
        const sources = [];
        const messages = [];
        const local = lookupReviewSuggestions(bank, question);
        const unresolved =
          local.state === "unknown" || local.state === "conflict";
        const sharedLookup = sharedOption.checked && agreed() && unresolved;
        const icodefLookup = onlineOption.checked && !question.context;
        if (sharedLookup || icodefLookup) {
          output.textContent = "正在查询在线题库…";
          const [shared, icodef] = await Promise.allSettled([
            sharedLookup ? queryKehangReviewBatch([question]) : null,
            icodefLookup ? queryIcodefReview(question) : null,
          ]);
          if (!panel.isConnected || recognizeStudyAssessment(location)) return;
          if (shared.status === "fulfilled" && shared.value) {
            sources.push(...shared.value.results[0]);
            if (shared.value.error)
              messages.push("课航共享题库 · " + shared.value.error);
            else if (!shared.value.results[0].length)
              messages.push("课航共享题库未命中。");
          } else if (shared.status === "rejected") {
            messages.push(
              "课航共享题库 · " + (shared.reason.message || "查询失败。"),
            );
          }
          if (icodef.status === "fulfilled" && icodef.value) {
            if (icodef.value.answers.length) sources.push(icodef.value);
            else messages.push("icodef 未命中。");
          } else if (icodef.status === "rejected") {
            messages.push(
              "icodef · " + (icodef.reason.message || "查询失败。"),
            );
          }
        }
        if (onlineOption.checked && question.context)
          messages.push(
            sharedOption.checked
              ? "含材料的题目仅查询课航共享题库和本地题库。"
              : "含材料的题目请查询本地题库。",
          );
        const result = sources.length
          ? lookupReviewSuggestions(bank, question, sources)
          : local;
        const status = {
          consensus: "找到答案 · 多数来源一致",
          single: "找到答案 · 单个来源",
          conflict: "来源有分歧，请核对候选答案。",
          unknown: "未命中，请核对题干和选项。",
        }[result.state];
        output.textContent = [
          status,
          ...result.candidates.map((candidate) => {
            const names = [
              ...candidate.sources,
              ...candidate.disputedSources.map(
                (name) => name + "（来源内部有分歧）",
              ),
            ];
            return (
              candidate.answer.join("、") + "（来源：" + names.join("、") + "）"
            );
          }),
          ...new Set(sources.map((source) => source.credit).filter(Boolean)),
          ...messages,
        ].join("\n");
        if (
          !panel.isConnected ||
          !get("review-ai").checked ||
          ["consensus", "single"].includes(result.state)
        )
          return;
        if (!agreed()) {
          output.textContent += "\n请先阅读并同意用户协议，再使用 AI。";
          return;
        }
        if (recognizeStudyAssessment(location))
          throw new Error("请在学习或复习页面使用题库。");
        if (kind !== "fill" && options.length > 8)
          throw new Error("AI 查询最多支持 8 个选项。");
        const choices = options.map((text, index) => ({
          key: String.fromCharCode(65 + index),
          text,
        }));
        const item = {
          id: "q1",
          kind,
          text: [question.context, stem].filter(Boolean).join("\n"),
          options: kind === "fill" ? [] : choices,
          ...(kind === "fill" ? { blankCount: question.blankCount } : {}),
        };
        const task = await billingTaskHash(
          "study-review-v1:" + JSON.stringify(item),
        );
        if (!panel.isConnected || recognizeStudyAssessment(location)) return;
        const credentials = await ensureAiBalance(true);
        if (!panel.isConnected || recognizeStudyAssessment(location)) return;
        output.textContent += "\n正在请求 AI 建议…";
        const data = await assistantRequest(
          "answers",
          {
            agreementVersion: AGREEMENT_VERSION,
            task,
            questions: [item],
            images: [],
          },
          null,
          credentials,
        );
        const answer = data.answers?.find(
          (candidate) => candidate.id === item.id,
        );
        const values = Array.isArray(answer?.choices) ? answer.choices : [];
        const text =
          kind === "fill"
            ? values
            : values.map(
                (key) => choices.find((choice) => choice.key === key)?.text,
              );
        const valid =
          answer?.certain === true &&
          text.length &&
          text.every((value) => typeof value === "string" && value.trim()) &&
          (kind === "fill"
            ? text.length === question.blankCount
            : new Set(text).size === text.length &&
              (kind === "multiple" ? text.length >= 2 : text.length === 1));
        output.textContent +=
          "\n" +
          (valid
            ? "AI 建议：" + text.join("、") + "，请核对。"
            : "AI 暂未返回可用建议。");
        applyAnswerQuota(data, credentials);
      } catch (error) {
        output.textContent += "\n" + (error.message || "请核对题目格式。");
      } finally {
        setBusy(false);
      }
    };
    const close = () => {
      panel.remove();
      opener?.focus();
    };
    get("review-close").onclick = close;
    panel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close();
    });
    get("review-title").focus();
    void updateState();
  }
  function mountStudyPlatform(adapter) {
    const host = document.createElement("div");
    host.id = "kehang-study-platform";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host{all:initial;position:fixed;left:18px;bottom:18px;z-index:2147483600;color:#174038;font:14px/1.5 system-ui,sans-serif}
        :host([data-dock="right"]){left:auto;right:18px}
        [hidden]{display:none!important}
        section,.settings{box-sizing:border-box;background:#f7fbf9;border:1px solid #b8d5cd;border-radius:14px;box-shadow:0 6px 22px #163c302a;padding:14px;width:min(310px,calc(100vw - 36px))}
        header,.actions,.log-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
        header{justify-content:space-between}
        h2,p{margin:0 0 8px}
        h2{font-size:15px}
        p{overflow-wrap:anywhere}
        .hint,time,#platform-version{font-size:12px;color:#456960}
        #platform-title{font-weight:600}
        #platform-status-line{display:flex;align-items:baseline;gap:6px}
        #platform-status{flex:1}
        #platform-log{font-size:11px;white-space:nowrap}
        button{border:1px solid #8cbbae;border-radius:7px;background:white;color:#145e4c;padding:5px 9px;font:inherit;cursor:pointer}
        #platform-toggle,#kh-consent-accept{background:#08715b;color:white;border-color:#08715b}
        button:disabled{opacity:.6;cursor:default}
        a{color:#075d4a}
        button:focus-visible,a:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #08715b;outline-offset:2px}
        .settings{position:absolute;bottom:0;left:0;max-height:80vh;overflow:auto}
        .log-guide,.log-tools,.log-entry{margin:8px 0}
        .log-entry{border-top:1px solid #dceae5;padding:6px 0}
        .log-entry strong{display:block}
        #kh-log-list{max-height:35vh;overflow:auto}
      </style>
      <section aria-label="课航学习助手">
        <header><h2>课航学习助手 <small id="platform-version"></small></h2><button id="platform-collapse" type="button" aria-expanded="true" aria-controls="platform-body">收起</button></header>
        <p id="platform-title"></p>
        <p id="platform-content" class="hint" hidden></p>
        <div id="platform-status-line"><p id="platform-status" role="status"></p><button id="platform-log" type="button" aria-haspopup="dialog">运行日志</button></div>
        <div id="platform-body">
          <p id="platform-guide" class="hint"></p>
          <div class="actions"><button id="platform-toggle" type="button">开启连播</button><button id="platform-review" type="button">复习题库</button><a id="platform-help" target="_blank" rel="noopener noreferrer">使用帮助</a></div>
        </div>
      </section>`;
    document.body.append(host);
    const directory = document.querySelector(
      ".chapter-content,.video-list,.source-list",
    );
    const directoryBounds = directory?.getBoundingClientRect();
    if (
      directoryBounds?.width &&
      directoryBounds.right <= window.innerWidth * 0.6
    )
      host.dataset.dock = "right";
    installControlStyles(root.host);
    diagnosticRoot = root;
    const get = (id) => root.getElementById(id);
    get("platform-version").textContent = "v" + scriptVersion;
    get("platform-help").href = helpHome;
    const toggle = get("platform-toggle");
    toggle.hidden = !adapter.autoplay;
    get("platform-log").onclick = () => runtimeLog(root);
    const review = get("platform-review");
    review.hidden = Boolean(recognizeStudyAssessment(location));
    review.onclick = () => {
      if (
        !recognizeStudyAssessment(location) &&
        adapter.read()?.kind !== "assessment"
      )
        openStudyReview(root);
    };
    get("platform-collapse").onclick = (event) => {
      const body = get("platform-body");
      body.hidden = !body.hidden;
      event.currentTarget.textContent = body.hidden ? "展开" : "收起";
      event.currentTarget.setAttribute("aria-expanded", String(!body.hidden));
    };

    const messages = {
      loading: ["正在等待课程内容加载", "请等待当前课程资源显示。"],
      idle: ["当前任务已识别", "可以查看课程原生控件。"],
      document: [
        "已识别课件或阅读任务",
        "在平台页面打开课件，完成后会重新检查任务状态。",
      ],
      assessment: ["当前页是练习或测验", "请在平台页面处理。"],
      exercise_manual: ["当前页是作业或练习", "请按平台要求作答、保存并提交。"],
      exam_entry: [
        "已识别考试入口",
        "请阅读平台考试说明并确认时间、次数等要求。",
      ],
      exam_active: [
        "已识别考试页面",
        "请使用页面原生控件作答与交卷，并核对提交结果。",
      ],
      exam_review: [
        "已识别成绩或复盘页面",
        "请查看已经公布的成绩、正确答案与解析。",
      ],
      live_scheduled: [
        "直播尚未开始",
        "请按课程时间表进入直播，开播后会重新检查状态。",
      ],
      live_active: [
        "当前是直播任务",
        "请在平台直播间观看，等待任务点完成标记。",
      ],
      live_replay: [
        "已识别直播回看任务",
        "请通过平台回看入口观看并确认任务点完成。",
      ],
      live_waiting: [
        "已识别直播或回看资源",
        "请打开平台提供的观看入口，检查任务状态。",
      ],
      live_complete: ["平台已确认直播任务完成", "请查看课程下一项任务。"],
      blocked: ["当前任务需要人工处理", "请先处理平台页面的提示，再继续连播。"],
      media_starting: ["正在启动平台播放器", "等待播放器开始播放。"],
      media_playing: ["正在播放当前任务", "等待平台确认任务完成。"],
      media_blocked: ["播放器需要手动启动", "请在课程页面点击播放。"],
      media_manual_pause: ["当前播放器已暂停", "请在课程页面继续播放。"],
      task_ready: ["平台已确认当前任务完成", "有下一项时会检查是否可以进入。"],
      navigation_started: ["已点击下一项", "正在等课程页面切换。"],
      navigation_ok: ["已确认进入下一项", "正在读取当前任务。"],
      navigation_timeout: [
        "未能确认下一项已打开",
        "请手动进入下一项后重新开启连播。",
      ],
      lease_wait: ["另一个标签页正在连播", "请先停止另一个标签页的连播。"],
      playback_stopped: ["当前连播已停止", "点击「开启连播」可继续。"],
    };
    let lastStatus,
      enabled = false,
      disposed = false,
      scheduled = 0,
      pending = null,
      stable = null,
      failedKey = null;
    let releaseLock = null,
      requestingLock = false;
    const mediaPlayback = new WeakMap();
    const visited = new Set();
    const preference = "kehang-study-enabled-" + adapter.id;

    function text(id, value) {
      const element = get(id);
      if (element.textContent !== value) element.textContent = value;
    }
    function status(code) {
      const [message, guide] = messages[code];
      text("platform-status", message);
      text("platform-guide", guide);
      const equivalent = {
        idle: "scanning",
        document: "task_pending",
        assessment: "quiz_manual",
        blocked: "task_pending",
        exercise_manual: "quiz_manual",
        exam_entry: "quiz_manual",
        exam_active: "quiz_manual",
        exam_review: "quiz_manual",
        live_scheduled: "task_pending",
        live_active: "task_pending",
        live_replay: "task_pending",
        live_waiting: "task_pending",
        live_complete: "task_ready",
      };
      if (lastStatus !== code && equivalent[code]) {
        diagnostic(equivalent[code]);
      } else if (lastStatus !== code) {
        diagnostic(code);
      }
      lastStatus = code;
    }
    function setEnabled(value, remember = true) {
      enabled = value;
      toggle.textContent = value ? "停止连播" : "开启连播";
      if (remember) {
        try {
          sessionStorage.setItem(preference, value ? "yes" : "no");
        } catch {
          /* Session storage can be unavailable. */
        }
      }
      if (value) {
        visited.clear();
        failedKey = null;
      } else {
        pending = null;
        stable = null;
        releaseLock?.();
        releaseLock = null;
      }
    }
    function schedule(delay = 65) {
      if (disposed || scheduled) return;
      scheduled = window.setTimeout(() => {
        scheduled = 0;
        if (!disposed) scan();
      }, delay);
    }
    const mediaSource = (media) => media.currentSrc || media.src || "";
    function wakePlayback() {
      if (disposed || document.hidden) return;
      window.clearTimeout(scheduled);
      scheduled = 0;
      schedule(0);
    }
    async function startMedia(task, media, playback) {
      const isCurrent = () => {
        if (disposed || !enabled || !media.isConnected) return false;
        const current = adapter.read();
        return (
          current?.key === task.key &&
          current.media === media &&
          playback.source === mediaSource(media)
        );
      };
      const started = () => {
        playback.state = "started";
      };
      await Promise.resolve();
      if (document.hidden || !isCurrent()) {
        if (mediaPlayback.get(media) === playback) mediaPlayback.delete(media);
        return;
      }
      media.addEventListener("playing", started, { once: true });
      try {
        await media.play();
        started();
      } catch (error) {
        if (!isCurrent() || playback.state === "started") return;
        if (
          error?.name === "AbortError" &&
          playback.attempts < 3 &&
          !media.ended
        ) {
          playback.state = "retry";
          playback.retryAt = Date.now() + 450;
        } else {
          playback.state = "blocked";
        }
      } finally {
        media.removeEventListener("playing", started);
        // A result from a former task must never mark the current media as blocked.
        if (
          playback.state === "pending" &&
          mediaPlayback.get(media) === playback
        )
          mediaPlayback.delete(media);
        schedule();
      }
    }
    function start() {
      if (enabled || requestingLock) return;
      if (!requireAgreement(root, start)) return;
      if (!navigator.locks?.request) {
        setEnabled(true);
        schedule();
        return;
      }
      requestingLock = true;
      navigator.locks
        .request(
          "kehang-study-" + adapter.id,
          { ifAvailable: true },
          (lock) => {
            requestingLock = false;
            if (!lock || disposed) {
              if (!disposed) status("lease_wait");
              return;
            }
            return new Promise((resolve) => {
              releaseLock = resolve;
              setEnabled(true);
              schedule();
            });
          },
        )
        .catch(() => {
          requestingLock = false;
          status("lease_wait");
        });
    }
    function scan() {
      if (toggle.hidden === adapter.autoplay) toggle.hidden = !adapter.autoplay;
      const task = adapter.read();
      const assessment = Boolean(
        task?.kind === "assessment" || recognizeStudyAssessment(location),
      );
      review.hidden = assessment;
      if (assessment) root.querySelector("#kh-review-library")?.remove();
      const title = task?.title
        ? adapter.name + " · " + task.title
        : adapter.name;
      text("platform-title", title);
      const currentMedia = task?.media;
      const content = currentMedia
        ? [currentMedia.tagName === "AUDIO" ? "音频" : "视频"]
        : task?.kind === "document"
          ? ["课件或阅读"]
          : [];
      if (
        currentMedia &&
        Number.isFinite(currentMedia.duration) &&
        currentMedia.duration > 0
      ) {
        const time = (value) =>
          Math.floor(value / 60) +
          ":" +
          String(Math.floor(value) % 60).padStart(2, "0");
        content.push(
          time(currentMedia.currentTime) + " / " + time(currentMedia.duration),
        );
      }
      get("platform-content").hidden = !content.length;
      text("platform-content", content.join(" · "));
      const now = Date.now();
      if (pending) {
        if (task?.key === pending.nextKey && task.kind !== "unknown") {
          pending = null;
          stable = null;
          status("navigation_ok");
        } else if (
          now >= pending.deadline ||
          (task?.key && task.key !== pending.key && task.kind !== "unknown")
        ) {
          failedKey = task?.key || pending.key;
          setEnabled(false);
          status("navigation_timeout");
          return;
        } else {
          return;
        }
      }
      if (task?.key === failedKey) return;
      if (!task || task.state === "loading") {
        stable = null;
        status("loading");
        return;
      }
      if (task.kind === "assessment") {
        stable = null;
        if (task.assessmentState && enabled) setEnabled(false);
        status(
          {
            entry: "exam_entry",
            exam: "exam_active",
            review: "exam_review",
            exercise: "exercise_manual",
          }[task.assessmentState] || "assessment",
        );
        return;
      }
      if (task.kind === "live") {
        status("live_" + (task.liveState || "waiting"));
        if (task.state !== "complete" || !task.next) {
          stable = null;
          return;
        }
      }
      if (task.state === "blocked") {
        stable = null;
        status("blocked");
        return;
      }
      if (task.state === "complete") {
        if (task.kind !== "live") status("task_ready");
        if (
          !enabled ||
          !task.next ||
          !task.nextKey ||
          !task.key ||
          document.hidden ||
          visited.has(task.key)
        )
          return;
        if (
          !stable ||
          stable.key !== task.key ||
          stable.nextKey !== task.nextKey ||
          stable.next !== task.next
        ) {
          stable = {
            key: task.key,
            next: task.next,
            nextKey: task.nextKey,
            since: now,
          };
          schedule(230);
          return;
        }
        if (now - stable.since < 220) {
          schedule(220 - (now - stable.since));
          return;
        }
        if (!task.next.isConnected) return;
        visited.add(task.key);
        pending = {
          key: task.key,
          nextKey: task.nextKey,
          deadline: now + 12000,
        };
        status("navigation_started");
        task.next.click();
        return;
      }
      stable = null;
      if (task.kind === "document") {
        status("document");
        return;
      }
      const media = task.media;
      if (!media || !enabled || media.ended) {
        status("idle");
        return;
      }
      const source = mediaSource(media);
      let playback = mediaPlayback.get(media);
      if (
        !playback ||
        playback.key !== task.key ||
        playback.source !== source
      ) {
        playback = {
          key: task.key,
          source,
          state: "idle",
          attempts: 0,
          retryAt: 0,
        };
        mediaPlayback.set(media, playback);
      }
      if (!media.paused && playback.state !== "pending") {
        playback.state = "started";
        status("media_playing");
        return;
      }
      if (playback.state === "blocked") {
        status("media_blocked");
        return;
      }
      if (playback.state === "started") {
        status("media_manual_pause");
        return;
      }
      if (document.hidden) return;
      status("media_starting");
      if (playback.state === "pending") return;
      if (playback.retryAt > now) {
        schedule(playback.retryAt - now);
        return;
      }
      playback.state = "pending";
      playback.attempts++;
      void startMedia(task, media, playback);
    }
    toggle.onclick = () => {
      if (enabled) {
        setEnabled(false);
        status("playback_stopped");
      } else start();
    };
    const disconnect = adapter.observe(() => schedule());
    const interval = window.setInterval(schedule, 1500);
    const restorePage = (event) => {
      if (event.persisted) wakePlayback();
    };
    document.addEventListener("visibilitychange", wakePlayback);
    window.addEventListener("pageshow", restorePage);
    window.addEventListener("pagehide", (event) => {
      if (event.persisted) return;
      disposed = true;
      window.clearTimeout(scheduled);
      window.clearInterval(interval);
      disconnect?.();
      document.removeEventListener("visibilitychange", wakePlayback);
      window.removeEventListener("pageshow", restorePage);
      setEnabled(false, false);
    });
    schedule();
    try {
      if (
        adapter.autoplay &&
        agreed() &&
        sessionStorage.getItem(preference) !== "no"
      )
        start();
    } catch {
      /* The manual toggle is still available. */
    }
  }
  // END STUDY PLATFORMS
  if (
    !validOrigin(location.origin) ||
    (isTop && recognizeStudyAssessment(location))
  ) {
    if (isTop && !document.getElementById("kehang-study-platform")) {
      const adapter = createStudyPlatformAdapter(window);
      if (adapter) mountStudyPlatform(adapter);
    }
    return;
  }

  function runtimeLog(root) {
    let panel = root.querySelector("#kh-logs");
    if (panel) {
      panel.closeLog?.();
      return;
    }
    const previousFocus = root.activeElement;
    panel = document.createElement("div");
    panel.className = "settings";
    panel.id = "kh-logs";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-labelledby", "kh-log-title");
    panel.innerHTML = `
      <h2 id="kh-log-title">运行日志</h2>
      <div class="log-guide" aria-live="polite">
        <strong id="kh-log-current"></strong>
        <p id="kh-log-next-step"></p>
      </div>
      <div class="log-tools">
        <label>筛选<select id="kh-log-filter">
          <option value="all">全部记录</option><option value="attention">需要留意</option>
          <option value="warn">注意</option><option value="error">错误</option><option value="info">信息</option>
        </select></label>
        <label><input id="kh-log-follow" type="checkbox" checked>自动跟随最新记录</label>
      </div>
      <div id="kh-log-list" role="region" aria-label="运行记录" tabindex="0"></div>
      <p class="hint">题目、答案、完整网址和次数码均不会写入日志。</p>
      <div class="actions">
        <button id="kh-log-export" type="button">导出中文日志</button>
        <button id="kh-log-clear" type="button" class="secondary">清空</button>
        <button id="kh-log-close" type="button" class="secondary">关闭</button>
      </div>`;
    const list = panel.querySelector("#kh-log-list");
    const filter = panel.querySelector("#kh-log-filter");
    const follow = panel.querySelector("#kh-log-follow");
    const current = panel.querySelector("#kh-log-current");
    const nextStep = panel.querySelector("#kh-log-next-step");
    const draw = () => {
      const snapshot = logSnapshot();
      const latest = snapshot.at(-1);
      const currentMessage = latest?.message || "暂无运行记录";
      const nextMessage =
        latest?.nextStep || "开启连播或执行截图后，这里会显示进度和操作提示。";
      if (current.textContent !== currentMessage)
        current.textContent = currentMessage;
      if (nextStep.textContent !== nextMessage)
        nextStep.textContent = nextMessage;
      const filtered = snapshot.filter(
        (entry) =>
          filter.value === "all" ||
          (filter.value === "attention"
            ? entry.level !== "info"
            : entry.level === filter.value),
      );
      const scroll = list.scrollTop;
      const rows = filtered.map((entry) => {
        const row = document.createElement("article");
        row.className = "log-entry";
        row.dataset.level = entry.level;
        const time = document.createElement("time");
        time.dateTime = entry.at;
        time.textContent = new Date(entry.at).toLocaleTimeString("zh-CN", {
          hour12: false,
        });
        const title = document.createElement("strong");
        title.textContent =
          entry.severity +
          " · " +
          entry.message +
          (entry.count > 1 ? "（" + entry.count + " 次）" : "") +
          (entry.http
            ? "（HTTP " + entry.http.status + "，" + entry.http.code + "）"
            : "");
        const guidance = document.createElement("p");
        guidance.textContent = entry.nextStep;
        row.append(time, title, guidance);
        return row;
      });
      if (rows.length) list.replaceChildren(...rows);
      else list.textContent = "当前筛选下没有运行记录。";
      list.scrollTop = follow.checked ? list.scrollHeight : scroll;
    };
    const close = () => {
      root.removeEventListener("kh-log", draw);
      panel.remove();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
    root.addEventListener("kh-log", draw);
    filter.addEventListener("change", draw);
    follow.addEventListener("change", () => {
      if (follow.checked) list.scrollTop = list.scrollHeight;
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
    panel.closeLog = close;
    panel.querySelector("#kh-log-close").onclick = close;
    panel.querySelector("#kh-log-clear").onclick = () => {
      diagnosticEvents.length = 0;
      draw();
    };
    panel.querySelector("#kh-log-export").onclick = () => {
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              { version: scriptVersion, events: logSnapshot() },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "课航超星助手-运行日志-" + scriptVersion + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    root.append(panel);
    draw();
    filter.focus();
  }
  let diagnosticProvider = () => ({
    settings: {
      rate: GM_getValue("playback-rate", 2),
      muted: GM_getValue("playback-muted", true),
    },
    state: {
      enabled: false,
      lease: "unknown",
      phase: diagnosticEvents.at(-1)?.code || "runtime_event",
    },
    media: [...document.querySelectorAll("video,audio")]
      .slice(0, 8)
      .map((media) => ({
        key: media,
        kind: media.tagName === "AUDIO" ? "audio" : "video",
        position: media.currentTime,
        duration: media.duration,
        rate: media.playbackRate,
        paused: media.paused,
        buffering: !media.paused && media.readyState < 3,
        ageMs: 0,
      })),
  });

  function diagnosticNumber(value, min, max, fallback = min) {
    return typeof value === "number" && Number.isFinite(value)
      ? Math.max(min, Math.min(max, value))
      : fallback;
  }

  function diagnosticEnvironment() {
    const ua = navigator.userAgent || "";
    const browser =
      /Edg\/(\d+)/.exec(ua) ||
      /Firefox\/(\d+)/.exec(ua) ||
      /Chrome\/(\d+)/.exec(ua);
    const family = /Edg\//.test(ua)
      ? "edge"
      : /Firefox\//.test(ua)
        ? "firefox"
        : /Chrome\//.test(ua)
          ? "chrome"
          : "unknown";
    const os = /Android/.test(ua)
      ? "android"
      : /iPhone|iPad/.test(ua)
        ? "ios"
        : /Windows/.test(ua)
          ? "windows"
          : /Macintosh/.test(ua)
            ? "macos"
            : /Linux/.test(ua)
              ? "linux"
              : "unknown";
    const host = location.hostname;
    const platform = /(^|\.)chaoxing\.com$/.test(host)
      ? "chaoxing"
      : /(^|\.)zhihuishu\.com$/.test(host)
        ? "zhihuishu"
        : /(^|\.)yuketang\.cn$/.test(host)
          ? "yuketang"
          : host === "hike-teaching-center.polymas.com"
            ? "polymas"
            : "unknown";
    let channel = "unknown";
    const info = typeof GM_info === "object" && GM_info ? GM_info : null;
    for (const value of [info?.script?.downloadURL, info?.script?.updateURL]) {
      if (typeof value !== "string") continue;
      try {
        const sourceHost = new URL(value).hostname;
        if (["auth.kehang.vip", "sq.bioexps.com"].includes(sourceHost))
          channel = "official";
        else if (/(^|\.)greasyfork\.org$/.test(sourceHost))
          channel = "greasyfork";
        else if (/(^|\.)scriptcat\.org$/.test(sourceHost))
          channel = "scriptcat";
        else if (sourceHost === "raw.githubusercontent.com") channel = "github";
      } catch {
        /* Never export metadata URLs. */
      }
      if (channel !== "unknown") break;
    }
    return {
      browser: family,
      major: Math.round(diagnosticNumber(Number(browser?.[1]), 0, 999)),
      os,
      platform,
      channel,
    };
  }

  function diagnosticEventsSnapshot() {
    return diagnosticEvents.slice(-50).map((value) => {
      const event = value && typeof value === "object" ? value : {};
      const code = Object.hasOwn(logMessages, event.code)
        ? event.code
        : "runtime_event";
      const date = new Date(event.at);
      const safe = {
        code,
        count: Math.round(diagnosticNumber(event.count, 1, 100000)),
        at: Number.isFinite(date.getTime())
          ? date.toISOString()
          : new Date().toISOString(),
      };
      const status = event.http?.status;
      if (Number.isInteger(status) && status >= 100 && status <= 599) {
        safe.http = {
          status,
          code: answerErrorLog.has(event.http?.code)
            ? event.http.code
            : "service_error",
        };
      }
      return safe;
    });
  }

  function createDiagnosticSession(category = "other") {
    const reference = crypto.randomUUID().replaceAll("-", "");
    const report = {
      schema: "kehang.diagnostic.v1",
      reportId: "KH-" + reference.slice(0, 16).toUpperCase(),
      createdAt: new Date().toISOString(),
      version: scriptVersion,
      category: ["playback", "quiz", "license", "update", "other"].includes(
        category,
      )
        ? category
        : "other",
      environment: diagnosticEnvironment(),
      settings: {},
      state: {},
      media: [],
      events: diagnosticEventsSnapshot(),
      samplingState: "not-started",
      samples: [],
    };
    const ids = new Map();
    const choice = (value, options, fallback) =>
      options.includes(value) ? value : fallback;
    const media = (raw) => {
      if (!raw || raw.key == null || !["audio", "video"].includes(raw.kind))
        return null;
      if (!ids.has(raw.key)) {
        if (ids.size >= 16) return null;
        ids.set(raw.key, "m" + (ids.size + 1));
      }
      return {
        id: ids.get(raw.key),
        kind: raw.kind,
        position: diagnosticNumber(raw.position, 0, 8640000),
        duration:
          typeof raw.duration === "number" && Number.isFinite(raw.duration)
            ? diagnosticNumber(raw.duration, 0, 8640000)
            : null,
        rate: diagnosticNumber(raw.rate, 0, 16),
        paused: raw.paused === true,
        buffering: raw.buffering === true,
        ageMs: Math.round(diagnosticNumber(raw.ageMs, 0, 3600000)),
      };
    };
    const read = () => {
      let raw;
      try {
        raw = diagnosticProvider() || {};
      } catch {
        raw = {};
      }
      const settings = raw.settings || {},
        state = raw.state || {};
      report.settings = {
        rate: diagnosticNumber(settings.rate, 0.25, 16, 2),
        muted: settings.muted !== false,
        studyMode: choice(
          settings.studyMode,
          ["automatic", "video", "copy"],
          "video",
        ),
        videoMode: choice(
          settings.videoMode,
          ["automatic", "video", "copy"],
          "copy",
        ),
        optionMs: Math.round(
          diagnosticNumber(settings.optionMs, 1000, 60000, 2000),
        ),
        questionMs: Math.round(
          diagnosticNumber(settings.questionMs, 1000, 60000, 5000),
        ),
        submitMs: Math.round(
          diagnosticNumber(settings.submitMs, 3000, 60000, 10000),
        ),
        autoSubmit: settings.autoSubmit === true,
        minimumRate: Math.round(
          diagnosticNumber(settings.minimumRate, 1, 100, 100),
        ),
      };
      report.state = {
        enabled: state.enabled === true,
        lease: choice(state.lease, ["owned", "blocked", "unknown"], "unknown"),
        phase: Object.hasOwn(logMessages, state.phase)
          ? state.phase
          : "runtime_event",
      };
      const values = Array.isArray(raw.media) ? raw.media : [];
      const mapped = values.slice(0, 8).map(media).filter(Boolean);
      return {
        mapped,
        active: media(
          values.find((item) => item?.active === true) || values[0],
        ),
      };
    };
    report.media = read().mapped;
    let interval = null,
      onUpdate = () => {},
      started = 0,
      wallStarted = 0;
    const update = () => {
      try {
        onUpdate(report);
      } catch {
        /* UI cannot affect the sampler. */
      }
    };
    const stop = (reason = "stopped") => {
      if (interval !== null) clearInterval(interval);
      interval = null;
      document.removeEventListener("visibilitychange", sample);
      window.removeEventListener("pagehide", interrupted);
      if (report.samplingState === "running") {
        report.samplingState = reason;
        report.events = diagnosticEventsSnapshot();
      }
      update();
    };
    const interrupted = () => stop("interrupted");
    const sample = () => {
      if (report.samplingState !== "running") return;
      const elapsedMs = Math.round(
        diagnosticNumber(performance.now() - started, 0, 86400000),
      );
      const wallMs = Math.max(
        report.samples.at(-1)?.wallMs || 0,
        Math.round(diagnosticNumber(Date.now() - wallStarted, 0, 86400000)),
      );
      const value = read();
      report.media = value.mapped;
      report.samples.push({
        elapsedMs,
        wallMs,
        hidden: document.hidden === true,
        media: value.active,
      });
      if (elapsedMs >= 60000 || wallMs >= 60000)
        stop(Math.max(elapsedMs, wallMs) > 65000 ? "interrupted" : "complete");
      else if (report.samples.length >= 121) stop("stopped");
      else update();
    };
    return {
      report,
      reference,
      start(callback = () => {}) {
        if (report.samplingState === "running") return;
        report.samples = [];
        report.samplingState = "running";
        started = performance.now();
        wallStarted = Date.now();
        onUpdate = callback;
        interval = setInterval(sample, 1000);
        document.addEventListener("visibilitychange", sample);
        window.addEventListener("pagehide", interrupted, { once: true });
        sample();
      },
      stop,
      text() {
        if (report.samplingState === "running")
          throw new Error("请先停止采样，再预览或导出");
        const text = JSON.stringify(report, null, 2);
        if (new TextEncoder().encode(JSON.stringify(report)).length > 56000)
          throw new Error("诊断包过大，请重新生成");
        return text;
      },
    };
  }

  function feedbackRequest(route, payload) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: serverEndpoint(licenseServerAddress(), "plugin-feedback/" + route),
        anonymous: true,
        redirect: "error",
        timeout: 15000,
        headers: { "Content-Type": "application/json" },
        data: JSON.stringify(payload),
        onload(response) {
          let value;
          try {
            value = JSON.parse(response.responseText);
          } catch {
            reject(new Error("服务暂未响应，请稍后重试，或保存反馈文件。"));
            return;
          }
          if (response.status >= 200 && response.status < 300 && value.ok)
            resolve(value);
          else
            reject(
              new Error(
                response.status === 429
                  ? "提交较频繁，请稍后重试。也可保存反馈文件。"
                  : "提交未成功，请稍后重试，或保存反馈文件。",
              ),
            );
        },
        onerror() {
          reject(new Error("网络连接失败，内容已保留。请重试或保存反馈文件。"));
        },
        ontimeout() {
          reject(new Error("提交等待超时，内容已保留。可以安全重试。"));
        },
      });
    });
  }

  function feedbackHistory() {
    const value = GM_getValue("kehang-feedback-history-v1", []);
    return Array.isArray(value)
      ? value
          .filter(
            (item) =>
              /^[a-f0-9]{32}$/.test(item?.reference) &&
              /^[a-f0-9]{64}$/.test(item?.secret),
          )
          .slice(-10)
          .map((item) => ({ reference: item.reference, secret: item.secret }))
      : [];
  }

  function feedbackView(root) {
    if (root.querySelector("#kh-feedback")) {
      root.querySelector("#kh-feedback-text")?.focus();
      return;
    }
    const previousFocus = root.activeElement;
    const view = document.createElement("div");
    view.className = "settings";
    view.id = "kh-feedback";
    view.setAttribute("role", "dialog");
    view.setAttribute("aria-labelledby", "kh-feedback-title");
    view.innerHTML =
      '<div class="kh-feedback-header"><h2 id="kh-feedback-title">遇到问题</h2><button id="kh-feedback-close" type="button" aria-label="关闭反馈">×</button></div><p class="hint">告诉我们发生了什么，我们来帮你排查。免费提交，不消耗 AI 次数。</p><label>哪里遇到问题？<select id="kh-feedback-category"><option value="playback">视频播放或翻页</option><option value="quiz">题库或自动答题</option><option value="license">AI 次数或次数码</option><option value="update">安装或更新</option><option value="other">其他问题</option></select></label><label>请简单描述一下<textarea id="kh-feedback-text" maxlength="1300" rows="4" placeholder="例如：切到其他标签页后，视频进度没有继续走。"></textarea></label><label><input id="kh-feedback-diag" type="checkbox" checked>附带运行信息，帮助定位问题</label><p class="hint">不含账号密码、KEY、设备编号或题目。自己填写的描述请勿包含这些信息。</p><div id="kh-feedback-playback"><button id="kh-feedback-sample" class="secondary" type="button">检查播放情况（约1分钟）</button><button id="kh-feedback-stop" class="secondary" type="button" hidden>结束检查</button><p id="kh-feedback-sample-state" class="hint" role="status">播放异常时可选；检查不会控制播放器。</p></div><button id="kh-feedback-send" type="button">提交问题</button><p id="kh-feedback-state" role="status" aria-live="polite"></p><button id="kh-feedback-history" class="secondary" type="button">查看处理进度</button><details id="kh-feedback-more"><summary>保存反馈文件 / 查看详情</summary><p class="hint">网络不通时，保存文件发给客服。查看详情不需要理解技术内容。</p><div class="kh-feedback-tools"><button id="kh-feedback-download" class="secondary" type="button">保存反馈文件</button><button id="kh-feedback-copy" class="secondary" type="button">复制运行信息</button></div><pre id="kh-feedback-preview"></pre></details><div id="kh-feedback-items"></div>';
    const get = (id) => view.querySelector("#kh-feedback-" + id);
    let session = createDiagnosticSession("playback"),
      pending = false;
    let reference = crypto.randomUUID().replaceAll("-", ""),
      secret =
        crypto.randomUUID().replaceAll("-", "") +
        crypto.randomUUID().replaceAll("-", "");
    let retryPayload = null;
    const draw = () => {
      const running = session.report.samplingState === "running";
      get("stop").hidden = !running;
      get("sample").hidden = running;
      get("playback").hidden = get("category").value !== "playback" && !running;
      for (const id of [
        "category",
        "text",
        "diag",
        "sample",
        "copy",
        "download",
      ])
        get(id).disabled =
          pending || (["copy", "download"].includes(id) && running);
      get("send").disabled = pending || running;
      get("send").textContent = pending
        ? "正在提交…"
        : retryPayload
          ? "重试提交"
          : "提交问题";
      if (running)
        get("sample-state").textContent =
          "检查中 " +
          Math.min(
            60,
            Math.round((session.report.samples.at(-1)?.wallMs || 0) / 1000),
          ) +
          "/60 秒。可以切到其他标签页，结束后回来。";
      else if (session.report.samplingState === "not-started")
        get("sample-state").textContent =
          "播放异常时可选；检查不会控制播放器。";
      else if (session.report.samplingState !== "not-started")
        get("sample-state").textContent =
          session.report.samplingState === "interrupted"
            ? "检查有中断，已保留记录。可直接提交给我们判断。"
            : "检查记录已准备好，提交问题时会一并附带。";
      if (get("more").open && !running) {
        try {
          get("preview").textContent = session.text();
        } catch (error) {
          get("state").textContent = error.message;
        }
      }
    };
    const edited = () => {
      if (retryPayload) {
        reference = crypto.randomUUID().replaceAll("-", "");
        secret =
          crypto.randomUUID().replaceAll("-", "") +
          crypto.randomUUID().replaceAll("-", "");
      }
      retryPayload = null;
    };
    const refresh = () => {
      edited();
      session.stop();
      session = createDiagnosticSession(get("category").value);
      draw();
    };
    get("category").onchange = refresh;
    get("text").oninput = () => {
      edited();
      draw();
    };
    get("diag").onchange = () => {
      edited();
      draw();
    };
    get("more").ontoggle = draw;
    get("sample").onclick = () => {
      refresh();
      session.start(draw);
    };
    get("stop").onclick = () => session.stop();
    get("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(session.text());
        get("state").textContent = "运行信息已复制，可以发给客服。";
      } catch {
        get("state").textContent = "未能复制，请使用「保存反馈文件」。";
      }
    };
    get("download").onclick = () => {
      try {
        const report = JSON.parse(session.text());
        const text = JSON.stringify(
          {
            diagnostic: report,
            description: get("text").value.trim().slice(0, 1300),
          },
          null,
          2,
        );
        const url = URL.createObjectURL(
          new Blob([text], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = report.reportId + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        get("state").textContent =
          "文件已准备下载，请发给客服；描述内容请先自行检查。";
      } catch (error) {
        get("state").textContent = error.message;
      }
    };
    get("send").onclick = async () => {
      if (pending || session.report.samplingState === "running") return;
      const description = get("text").value.trim();
      if ([...description].length < 5) {
        get("state").textContent = "请再描述具体一点，至少填写5个字。";
        get("text").focus();
        return;
      }
      pending = true;
      draw();
      try {
        if (!retryPayload) {
          if (session.report.samplingState === "not-started")
            session = createDiagnosticSession(get("category").value);
          retryPayload = {
            reference,
            secret,
            category: get("category").value,
            description,
            clientVersion: scriptVersion,
            ...(get("diag").checked
              ? { diagnostics: JSON.parse(session.text()) }
              : {}),
          };
        }
        const result = await feedbackRequest("submit", retryPayload);
        const history = feedbackHistory().filter(
          (item) => item.reference !== reference,
        );
        history.push({ reference, secret });
        let historySaved = true;
        try {
          await GM_setValue("kehang-feedback-history-v1", history.slice(-10));
        } catch {
          historySaved = false;
        }
        if (view.isConnected) {
          get("state").textContent =
            "问题已收到，编号 " +
            result.id.slice(0, 8).toUpperCase() +
            (historySaved
              ? "。可点击「查看处理进度」查看回复。"
              : "。浏览器未能保存查询记录，请记下编号联系官网客服。");
          get("text").value = "";
        }
        reference = crypto.randomUUID().replaceAll("-", "");
        secret =
          crypto.randomUUID().replaceAll("-", "") +
          crypto.randomUUID().replaceAll("-", "");
        retryPayload = null;
      } catch (error) {
        if (view.isConnected) get("state").textContent = error.message;
      } finally {
        pending = false;
        draw();
      }
    };
    get("history").onclick = async () => {
      const history = feedbackHistory().slice(-5).reverse();
      get("items").replaceChildren();
      if (!history.length) {
        get("state").textContent =
          "这台浏览器暂时没有反馈记录。提交后可在这里查看。";
        return;
      }
      get("history").disabled = true;
      try {
        for (const item of history) {
          const result = await feedbackRequest("status", item);
          if (!view.isConnected) break;
          const entry = document.createElement("article");
          const states = {
            open: "已收到，等待处理",
            processing: "正在处理",
            resolved: "已回复",
            closed: "已结束",
          };
          entry.textContent =
            "编号 " +
            item.reference.slice(0, 8).toUpperCase() +
            " · " +
            (states[result.feedback.state] || "处理中") +
            "\n" +
            (result.feedback.reply || "收到后我们会尽快排查。");
          get("items").append(entry);
        }
      } catch (error) {
        if (view.isConnected) get("state").textContent = error.message;
      } finally {
        get("history").disabled = false;
      }
    };
    const close = () => {
      session.stop();
      view.remove();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
    get("close").onclick = close;
    view.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
    root.append(view);
    get("text").focus();
    draw();
  }

  if (
    isTop &&
    validOrigin(location.origin) &&
    /\/mycourse\/studentcourse\/?$/.test(location.pathname) &&
    GM_getValue("kehang-prefer-fanya", true)
  ) {
    const classId =
      courseParams.get("clazzid") || courseParams.get("clazzId") || "";
    const entryKey =
      "kehang-fanya-switch-v2-" + (COURSE_ID || "course") + ":" + classId;
    const entryTimeout = 20000;
    const isEntry = (element) =>
      (element.innerText || element.textContent || "").replace(/\s+/g, "") ===
      "体验新版";
    const entryControl = 'a,button,[role="button"]';
    const enabledEntry = (element) =>
      visible(element) &&
      !element.closest(
        '[hidden],[aria-hidden="true"],[inert],[disabled],[aria-disabled="true"]',
      );

    function startEntryScan() {
      try {
        const lastAttempt = Number(sessionStorage.getItem(entryKey));
        if (lastAttempt > 0 && Date.now() - lastAttempt < entryTimeout) return;
      } catch {
        /* Session storage may be unavailable. */
      }
      const observer = new MutationObserver(tryNew);
      const timer = setTimeout(stop, entryTimeout);
      function stop() {
        observer.disconnect();
        clearTimeout(timer);
        window.removeEventListener("pagehide", stop);
      }
      function tryNew() {
        if (
          location.pathname !== pageUrl.pathname ||
          !agreed() ||
          !GM_getValue("kehang-prefer-fanya", true)
        ) {
          stop();
          return;
        }
        const controls = new Set();
        for (const entry of document.querySelectorAll(".experience")) {
          if (!enabledEntry(entry)) continue;
          const nested = [...entry.querySelectorAll(entryControl)].filter(
            isEntry,
          );
          if (nested.length)
            nested
              .filter(enabledEntry)
              .forEach((control) => controls.add(control));
          else if (entry instanceof HTMLElement && isEntry(entry)) {
            const parent = entry.closest(entryControl);
            controls.add(parent && isEntry(parent) ? parent : entry);
          }
        }
        if (!controls.size) {
          for (const control of document.querySelectorAll(entryControl)) {
            if (isEntry(control) && enabledEntry(control))
              controls.add(control);
          }
        }
        if (controls.size !== 1) return;
        stop();
        try {
          sessionStorage.setItem(entryKey, String(Date.now()));
        } catch {
          /* Continue without a stored attempt. */
        }
        controls.values().next().value.click();
      }
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "class",
          "style",
          "disabled",
          "aria-disabled",
          "hidden",
          "aria-hidden",
          "inert",
        ],
      });
      window.addEventListener("pagehide", stop, { once: true });
      tryNew();
    }

    if (agreed()) startEntryScan();
    else {
      const entry = document.createElement("div");
      entry.style.cssText =
        "position:fixed;bottom:16px;left:16px;z-index:2147483640;background:white;padding:16px;border:1px solid #ccd;border-radius:12px;max-width:380px";
      entry.innerHTML =
        '<strong>课航超星助手</strong><p>阅读协议后，可自动点击页面上的“体验新版”。</p><button type="button">阅读用户协议</button>';
      document.body.append(entry);
      entry.querySelector("button").onclick = () =>
        consentView(entry, () => {
          entry.remove();
          startEntryScan();
        });
    }
  }

  if (isTop && !controllerPage) return;

  async function saveBalance(credentials) {
    if (checkingLicense) return { ok: false, message: "正在查询次数码" };
    const generation = ++balanceGeneration;
    checkingLicense = assistantRequest("status", {}, null, credentials);
    try {
      const data = await checkingLicense;
      if (generation !== balanceGeneration)
        return { ok: false, message: "次数码操作已取消" };
      if (quizRun && savedLicense?.key !== credentials.key)
        stopQuiz("次数码已更换，自动测验已暂停", true);
      savedLicense = credentials;
      GM_setValue(licenseStorageKey, credentials);
      setAssistantInfo(data);
      return { ok: true, message: balanceStatus() };
    } catch (error) {
      return { ok: false, message: error.message };
    } finally {
      checkingLicense = null;
      renderLicense();
    }
  }

  function checkUpdatesWhenDue() {
    if (licenseNow() >= updateCheckAt && !checkingUpdate) checkForUpdates();
  }

  function newerVersion(candidate, installed) {
    if (!/^\d+(?:\.\d+){1,3}$/.test(candidate)) return false;
    const newer = candidate.split(".").map(Number);
    const current = installed.split(".").map(Number);
    for (
      let index = 0;
      index < Math.max(newer.length, current.length);
      index++
    ) {
      if ((newer[index] || 0) !== (current[index] || 0))
        return (newer[index] || 0) > (current[index] || 0);
    }
    return false;
  }

  function releaseDownload(value, base) {
    if (typeof value !== "string") return null;
    let url;
    try {
      url = new URL(value, base + "/");
    } catch {
      return null;
    }
    const server = new URL(base + "/");
    if (
      url.origin !== server.origin ||
      !url.pathname.startsWith(server.pathname) ||
      url.username ||
      url.password ||
      url.hash
    )
      return null;
    return url.href;
  }

  // Greasy Fork distribution: updates are managed by the userscript manager.
  // Do not poll the off-site release API or redirect users to another script download.
  function checkForUpdates() {
    checkingUpdate = false;
    updateCheckAt = Infinity;
    updateMessage = "此版本由 Greasy Fork 分发，请在油猴管理面板检查更新。";
    renderUpdate();
  }

  const playbackScopeKey = "playback-scope-" + COURSE_ID;
  let playbackScope =
    controllerPage && GM_getValue(playbackScopeKey, "all") === "first"
      ? "first"
      : "all";
  const playbackRates = [1, 1.25, 1.5, 1.75, 2];
  const normalizePlaybackRate = (value) =>
    playbackRates.includes(Number(value)) ? Number(value) : 2;
  const playbackRateKey = "playback-rate";
  let playbackRate = normalizePlaybackRate(
    controllerPage ? courseSetting(playbackRateKey, 2) : 2,
  );
  const mutePlaybackKey = "playback-muted";
  let mutePlayback = controllerPage
    ? courseSetting(mutePlaybackKey, true) !== false
    : true;
  function setMutePlayback(value) {
    mutePlayback = Boolean(value);
    saveScopedSetting(mutePlaybackKey, mutePlayback);
    for (const media of localVideos.values()) applyVideoPlaybackRate(media);
    broadcastPlayback();
  }
  let active = null;
  let moving = false;
  let navigationIntent = null;
  let restoredBackward = false;
  let firstPlaybackTask = null;
  let sawEnd = false;
  let lastArrival = Date.now();
  let quizTimer = null;
  let quizPlaybackSuspension = null;
  let pageArrived = Date.now();
  let readyToAdvanceSince = 0;
  let advanceEvidence = "";
  let advanceCheckAt = 0;
  let advanceCheckTimer = null;
  let previousCompletionMarkers = new WeakSet();
  let previousCardsDocuments = new WeakMap();
  let pageAdvanceAttempted = false;
  let quizOutcomeOnPage = "";
  let quizSkipped = false;
  const quizFrames = new Map();
  const completedQuizSources = new Set();
  const frameIds = new WeakMap();
  const remoteVideos = new Map();
  const localVideos = new Map();
  let manualPausedVideos = new WeakSet();
  const localLaunchers = new Map();
  const groupIds = new WeakMap();
  let clickedLaunchers = new WeakSet();
  const PLAY_BUTTONS =
    ".vjs-big-play-button,.prism-big-play-btn,.plyr__control--overlaid,.vjs-audio .vjs-play-control,[data-audio-player] [data-play-toggle]";
  const playerOrderSelector = "video,audio,iframe," + PLAY_BUTTONS;
  const playerOrder = new WeakMap();
  const videoFramePath = /\/ananas\/modules\/(?:video|audio)(?:\/|[?#]|$)/i;
  const videoTaskSelector =
    ".ans-attach-ct,.ans-job,.ans-task,.video-task,[data-task-type]";
  const taskDoneSelector =
    '[data-task-status="completed"],[data-task-status="complete"],[data-task-status="finished"]';
  const taskPendingSelector =
    '[data-task-status="pending"],[data-task-status="incomplete"]';
  const completeTaskLabel = /^[✓✔√\s]*任务点\s*[:：]?\s*已完成[。！!]?$/;
  const completionMarkers =
    '.ans-job-icon,[title*="任务点"],[aria-label*="任务点"],[role="status"],p,span,div';
  const workFramePath =
    /\/(?:work|exam)(?:\/|[?#]|$)|\/ananas\/modules\/(?:work|exam)(?:\/|[?#]|$)/i;
  const firstPlayerWait = 2500;
  const prefix = crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  let sequence = 0;
  let status = () => {};
  let renderButton = () => {};
  let renderPlaybackRate = () => {};
  let refreshStudyContext = () => {};
  let syncPage = () => {};
  let scanningLocalPage = false;
  let setPlaybackEnabled = () => {};
  let showCapture = () => {};
  let captureSession = null;
  let frameCapturing = false;
  let screenshotRenderer = null;
  let localActiveVideo = null;
  const videoQuestionStates = new WeakMap();

  const mediaElementSelector = "video,audio";
  const mediaPlayerSelector =
    ".video-js,.prism-player,.plyr,.audio-player,[data-audio-player]";

  function usableAudio(audio) {
    if (audio?.tagName !== "AUDIO" || !audio.isConnected) return false;
    if (
      !audio.currentSrc &&
      !audio.getAttribute("src") &&
      !audio.querySelector("source[src]")
    )
      return false;
    const root = audio.closest(mediaPlayerSelector);
    if (root?.querySelector("video")) return false; // Ignore an auxiliary audio beside a primary video.
    return visible(audio) || Boolean(root && visible(root));
  }

  function mediaVisible(media) {
    return media?.tagName === "AUDIO"
      ? usableAudio(media)
      : visible(media) || Boolean(launchButton(media));
  }

  function hasPlayableMedia(root) {
    return Boolean(
      root &&
        [...root.querySelectorAll(mediaElementSelector)].some(mediaVisible),
    );
  }

  const mediaRateStates = new WeakMap();
  function resetMediaRateState(video) {
    const state = mediaRateStates.get(video);
    if (state?.timer) clearTimeout(state.timer);
    mediaRateStates.delete(video);
  }
  function applyVideoPlaybackRate(video) {
    if (!configured || !enabled || !video?.isConnected || video.ended) return;
    let state = mediaRateStates.get(video);
    if (!state || state.target !== playbackRate) {
      resetMediaRateState(video);
      state = {
        target: playbackRate,
        applying: false,
        attempts: 0,
        lastWrite: 0,
        timer: null,
        synced: false,
      };
      mediaRateStates.set(video, state);
    }
    if (state.applying) return;
    // A mute/default-rate failure must not prevent the actual playback-rate update.
    try {
      if (video.muted !== mutePlayback) video.muted = mutePlayback;
    } catch {}
    try {
      if (video.defaultPlaybackRate !== playbackRate)
        video.defaultPlaybackRate = playbackRate;
    } catch {}
    const now = performance.now();
    const matches = () =>
      Math.abs(Number(video.playbackRate) - playbackRate) < 0.01;
    if (matches() && now - state.lastWrite >= 800) state.attempts = 0;
    if (
      (!matches() || !state.synced) &&
      state.attempts < 8 &&
      (state.attempts < 2 || !state.lastWrite || now - state.lastWrite >= 250)
    ) {
      state.applying = true;
      state.attempts++;
      state.lastWrite = now;
      try {
        // Use only an existing Video.js player: do not instantiate or replace the platform player.
        const page =
          typeof unsafeWindow === "undefined" ? window : unsafeWindow;
        const root = video.closest(".video-js,video-js");
        const player =
          root?.id && typeof page.videojs?.getPlayer === "function"
            ? page.videojs.getPlayer(root.id)
            : null;
        if (
          player &&
          typeof player.playbackRate === "function" &&
          (typeof player.isDisposed !== "function" || !player.isDisposed()) &&
          Math.abs(Number(player.playbackRate()) - playbackRate) >= 0.01
        )
          player.playbackRate(playbackRate);
      } catch {
        /* Native media remains the fallback if the platform adapter is unavailable. */
      }
      try {
        if (!matches()) video.playbackRate = playbackRate;
      } catch {}
      state.applying = false;
      state.synced = true;
    }
    // Verify after the player has had time to finish its own start/restore handlers.
    // Bounded retries avoid fighting a player that explicitly refuses the requested speed.
    if (
      !state.timer &&
      state.attempts < 8 &&
      (!matches() || now - state.lastWrite < 800)
    ) {
      state.timer = setTimeout(() => {
        state.timer = null;
        if (mediaRateStates.get(video) === state) applyVideoPlaybackRate(video);
      }, 850);
    }
  }

  function setPlaybackRate(value) {
    playbackRate = normalizePlaybackRate(value);
    saveScopedSetting(playbackRateKey, playbackRate);
    for (const video of localVideos.values()) applyVideoPlaybackRate(video);
    broadcastPlayback();
    renderPlaybackRate();
  }

  function resumePlaybackAfterQuizNavigation() {
    if (!quizPlaybackSuspension || quizPlaybackSuspension === quizContext())
      return false;
    const resume = GM_getValue("enabled-" + COURSE_ID, true);
    if (quizRun) stopQuiz("已离开测验页，已停止旧测验操作", true);
    quizPlaybackSuspension = null;
    if (resume) setPlaybackEnabled(true);
    return Boolean(resume);
  }

  function setPlaybackScope(value) {
    const scope = value === "first" ? "first" : "all";
    if (scope === playbackScope) return;
    playbackScope = scope;
    GM_setValue(playbackScopeKey, scope);
    if (!enabled || moving) return;
    firstPlaybackTask = null;
    if (scope === "first") {
      const first = firstPlaybackVideo();
      if (first?.ended) sawEnd = true;
    }
    choose();
  }

  const videoQuizBoxSelector =
    ".ans-videoquiz,.ans-videoquiz-container,.vjs-question-dialog,.vjs-quiz-dialog,[data-video-quiz]";
  const videoQuizType =
    /^(?:[【\[])?(单选题|单项题|单项选择题|多选题|多项选择题|判断题)(?:[】\]:：]|\s|$)/;
  const videoQuizKinds = {
    单选题: "single",
    单项题: "single",
    单项选择题: "single",
    多选题: "multiple",
    多项选择题: "multiple",
    判断题: "judge",
  };
  const videoAutomationAllowed = () =>
    localFeaturesAllowed() && executorOwned();
  let videoQuizMode = "video";
  let videoQuizGeneration = 0;
  let videoQuizTiming = null;
  let videoQuizRequest = null;

  function videoQuizAction(box, pattern) {
    return [
      ...box.querySelectorAll(
        'button,a,input[type="button"],input[type="submit"],[role="button"],.ans-videoquiz-submit',
      ),
    ].find(
      (control) =>
        visible(control) &&
        pattern.test(
          (cleanText(control) || control.value || "").replace(/\s+/g, ""),
        ),
    );
  }

  const VIDEO_NATIVE_OPTION = 'input[type="radio"],input[type="checkbox"]';
  const VIDEO_OPTION_ROW =
    'label,li,[role="radio"],[role="checkbox"],.ans-videoquiz-option,.answerOption,.option,[data-option-key]';
  const VIDEO_OPTION_ICON =
    '[role="radio"],[role="checkbox"],.radio,.checkbox,.radio-indicator,.checkbox-indicator,' +
    ".ans-videoquiz-radio,.ans-videoquiz-checkbox,.ans-videoquiz-option-icon";
  const VIDEO_OPTION_SELECTED =
    '[aria-checked="true"],[aria-selected="true"],[data-checked="true"],[data-selected="true"],' +
    ".selected,.checked,.is-selected,.is-checked,.radio-checked,.checkbox-checked," +
    ".ans-videoquiz-selected,.ans-videoquiz-checked,.ans-videoquiz-radio-checked,.ans-videoquiz-option-checked";

  function videoOptionText(row) {
    const text = cleanText(row)
      .normalize("NFKC")
      .replace(/[\u200b-\u200d\ufeff]/g, "");
    const marked = /^([A-H])(?:\s*[、.，,:)]\s*|\s+)([\s\S]*)$/.exec(text);
    return marked
      ? { key: marked[1], text: marked[2].trim() }
      : structuredOption(row) || { key: null, text };
  }

  function videoOptions(box, kind) {
    const native = [...box.querySelectorAll(VIDEO_NATIVE_OPTION)]
      .map((input) => {
        const row = optionTextContainer(input, box);
        return { input, row: row === box ? input : row };
      })
      .filter(({ input, row }) => visible(input) || visible(row));
    let choices = native;
    if (choices.length < 2) {
      const hasOptionText = (row) => {
        if (!visible(row)) return false;
        const { key, text } = videoOptionText(row);
        return key && (text || row.querySelector("img,svg,canvas,math"));
      };
      const rows = [...box.querySelectorAll(VIDEO_OPTION_ROW)].filter(
        hasOptionText,
      );
      let optionRows = rows.filter(
        (row) => !rows.some((other) => other !== row && row.contains(other)),
      );
      if (optionRows.length < 2) {
        // Some player versions put the letter, label and radio styling in plain sibling rows.
        for (const group of box.querySelectorAll(
          'div,ul,ol,section,[role="radiogroup"],[role="group"]',
        )) {
          const siblings = [...group.children].filter(hasOptionText);
          if (
            siblings.length >= 2 &&
            siblings.length <= 8 &&
            siblings.every(
              (row, index) =>
                videoOptionText(row).key === String.fromCharCode(65 + index),
            )
          ) {
            optionRows = siblings;
            break;
          }
        }
      }
      if (optionRows.length >= 2) choices = optionRows.map((row) => ({ row }));
    }
    return choices.map(({ input, row }, index) => {
      const marker = videoOptionText(row);
      const icon = [...row.querySelectorAll(VIDEO_OPTION_ICON)].find(visible);
      const control = input || row;
      const clickTarget = input && visible(input) ? input : row;
      const key =
        kind === "judge"
          ? normalizeChoice(marker.text) ||
            normalizeChoice(input?.value) ||
            marker.key
          : marker.key ||
            (/^[A-H]$/i.test(input?.value) ? input.value.toUpperCase() : null);
      return {
        index,
        key,
        text: marker.text,
        control,
        label: row,
        clickTarget,
        icon,
        selected: () =>
          input
            ? Boolean(input.checked)
            : Boolean(
                row.matches(VIDEO_OPTION_SELECTED) ||
                  [...row.querySelectorAll(VIDEO_OPTION_SELECTED)].some(
                    visible,
                  ) ||
                  icon?.matches(".active,.on"),
              ),
      };
    });
  }

  function videoQuestion(video) {
    const root = playerRoot(video);
    if (
      !root?.querySelectorAll ||
      root === document.body ||
      root === document.documentElement
    )
      return null;
    const known = [...root.querySelectorAll(videoQuizBoxSelector)].filter(
      visible,
    );
    const candidates = known.length
      ? known
      : [...root.querySelectorAll('div,section,form,[role="dialog"]')].filter(
          visible,
        );
    const matches = [];
    for (const box of candidates) {
      const text = cleanText(box);
      const submit = videoQuizAction(box, /^(提交|提交答案|确定)$/);
      const proceed = videoQuizAction(
        box,
        /^(继续学习|继续观看|继续播放|下一题)$/,
      );
      const skip = videoQuizAction(box, /^(跳过此题|跳过本题|跳过)$/);
      const typeLabel = [
        ...box.querySelectorAll(
          ".ans-videoquiz-type,[data-question-type],span,p,div,strong,h1,h2,h3,h4",
        ),
      ].find(
        (node) =>
          visible(node) && Object.hasOwn(videoQuizKinds, cleanText(node)),
      );
      const type = typeLabel
        ? cleanText(typeLabel)
        : videoQuizType.exec(text)?.[1];
      if (
        (!type && !box.matches(videoQuizBoxSelector)) ||
        (!submit && !proceed && !skip && !box.matches(videoQuizBoxSelector))
      )
        continue;
      const kind = videoQuizKinds[type];
      const options = videoOptions(box, kind);
      let stem =
        cleanText(
          box.querySelector(
            ".question-title,.stem,[data-question-text],.ans-videoquiz-title,.ans-videoquiz-question,.tkItem_title,h3,h4",
          ),
        ) ||
        text
          .split(/\n\s*(?:A[、.．，,\s]|正确\s*$|错误\s*$)/m)[0]
          .replace(videoQuizType, "")
          .trim();
      // Feedback and action text must never become part of the question identity.
      stem = stem
        .split(
          /(?:真遗憾[，,！!\s]*再接再厉|回答错误|答案错误|回答正确|答案正确|答对了|提交答案|继续学习|继续观看|继续播放)/,
        )[0]
        .trim();
      const signature = JSON.stringify([
        kind,
        stem,
        options.map((option) => [option.key, option.text]),
      ]);
      matches.push({
        box,
        submit,
        proceed,
        skip,
        kind,
        stem,
        options,
        signature,
      });
    }
    return (
      matches.find(
        (item) =>
          !matches.some(
            (other) => other !== item && item.box.contains(other.box),
          ),
      ) || null
    );
  }

  function videoQuestionFeedback(question) {
    const controls = [
      ...question.box.querySelectorAll(
        '[role="alert"],[role="status"],div,p,span',
      ),
    ].filter(
      (node) =>
        visible(node) &&
        !question.options.some((option) => option.label?.contains(node)),
    );
    const wrong =
      /^(?:回答错误|答案错误|回答不正确|答案不正确|答错了?|很遗憾[，,！!\s]*(?:答错|回答错误)|真遗憾[，,！!\s]*再接再厉)(?:[。！!，,\s]|$)/;
    const correct =
      /^(?:回答正确|答案正确|答对了|恭喜你[，,！!\s]*答对了)(?:[。！!，,\s]|$)/;
    for (const [result, pattern] of [
      ["wrong", wrong],
      ["correct", correct],
    ]) {
      // Prefer the message itself to a container that repeats its text.
      const node = controls.findLast((element) =>
        pattern.test(cleanText(element)),
      );
      if (node)
        return {
          result,
          node,
          content: node.firstChild,
          text: cleanText(node),
        };
    }
    return null;
  }

  function stopVideoFeedbackWatch(attempt) {
    attempt?.submission?.observer?.disconnect();
  }

  function beginVideoSubmission(question, attempt, feedback) {
    stopVideoFeedbackWatch(attempt);
    const submission = {
      time: Date.now(),
      previousWrong: feedback,
      feedbackUpdated: false,
      choice: attempt.lastChoice,
      readySince: 0,
      consumed: false,
    };
    // Reused text nodes and identical textContent assignments still produce mutations.
    // Observe only feedback changes: option styling and button updates are not a verdict.
    submission.observer = new MutationObserver((records) => {
      if (attempt.submission !== submission) return;
      const current = videoQuestionFeedback(question);
      if (!current) {
        submission.previousWrong = null;
        return;
      }
      const messages = [feedback?.node, current.node].filter(Boolean);
      if (
        records.some((record) =>
          messages.some(
            (node) =>
              record.target === node ||
              node.contains(record.target) ||
              (record.type === "attributes" && record.target.contains(node)) ||
              (record.type === "childList" &&
                [...record.addedNodes, ...record.removedNodes].some(
                  (changed) => changed === node || changed.contains?.(node),
                )),
          ),
        )
      ) {
        submission.feedbackUpdated = true;
      }
    });
    attempt.submission = submission;
    submission.observer.observe(question.box, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden"],
    });
    return submission;
  }

  function cancelVideoQuestion() {
    if (!videoQuizRequest) return;
    const run = videoQuizRequest;
    videoQuizRequest = null;
    run.request?.abort?.();
  }

  function changeVideoQuizConfig(mode, generation) {
    if (mode !== videoQuizMode || generation !== videoQuizGeneration)
      cancelVideoQuestion();
    videoQuizMode = mode;
    videoQuizGeneration = generation;
  }

  function videoQuestionIsCurrent(run) {
    const { video, question, generation } = run;
    if (
      !enabled ||
      !videoAutomationAllowed() ||
      videoQuizMode !== "automatic" ||
      generation !== videoQuizGeneration ||
      localActiveVideo !== video ||
      video.ended ||
      !video.isConnected ||
      location.href !== run.url
    )
      return false;
    const current = videoQuestion(video);
    return (
      current?.box === question.box &&
      isAllowedStudyPractice(document, current.box) &&
      current.signature === question.signature &&
      current.submit === question.submit &&
      current.submit &&
      !unavailable(current.submit) &&
      !videoQuestionFeedback(current)
    );
  }

  async function answerMultipleVideoQuestion(video, id, question, attempt) {
    const notify = (phase) => send({ type: "VIDEO_QUESTION", id, phase });
    const run = {
      billingTask: "video:" + question.signature,
      video,
      question,
      generation: videoQuizGeneration,
      url: location.href,
      request: null,
    };
    videoQuizRequest = run;
    const stillCurrent = () =>
      videoQuizRequest === run && videoQuestionIsCurrent(run);
    const selection = () =>
      question.options
        .filter((option) => option.selected())
        .map((option) => option.key)
        .join(",");
    const selectedBefore = selection();
    try {
      const { stem, options } = question;
      const valid =
        options.length >= 2 &&
        options.length <= 8 &&
        options.every(
          (option) =>
            option.key &&
            option.label &&
            visible(option.label) &&
            !unavailable(option.control),
        ) &&
        new Set(options.map((option) => option.key)).size === options.length;
      if (!valid) {
        notify("unmatched");
        return;
      }
      const needsImage =
        hasEncodedFont(question.box) ||
        question.box.querySelector("img,svg,canvas");
      if (needsImage && !modelSupportsImages()) {
        notify("image-required");
        return;
      }
      const descriptor = {
        id: "q1",
        kind: question.kind,
        stem,
        text: stem,
        options: options.map(({ key, text }) => ({ key, text, content: text })),
      };
      const snapshot = { questions: [descriptor], pages: [] };
      if (needsImage) {
        notify("capturing");
        await document.fonts?.ready;
        if (!stillCurrent() || selectedBefore !== selection()) return;
        const canvas = await getScreenshotRenderer()(question.box, {
          scale: 1.5,
          logging: false,
          backgroundColor: "#202020",
          ignoreElements: (e) => e.tagName === "VIDEO",
        });
        if (!canvas.width || !canvas.height)
          throw new Error("视频弹题截图为空");
        snapshot.visualQuestion = "q1";
        snapshot.pages = [canvas.toDataURL("image/png")];
        if (hasEncodedFont(question.box)) snapshot.encodedQuestions = ["q1"];
      }
      if (!stillCurrent() || selectedBefore !== selection()) return;
      notify("requesting");
      const assertCurrent = () => {
        if (!stillCurrent()) throw new Error("视频题目已变化");
      };
      const answers = await resolveStudyPracticeBatch(
        run,
        snapshot,
        await readStudyReviewSources(),
        assertCurrent,
      );
      if (!stillCurrent() || selectedBefore !== selection()) return;
      const answer = answers[0];
      if (choiceAnswerProblem(descriptor, answer)) {
        notify("uncertain");
        return;
      }
      const keys = answer.choices;
      const timing = videoQuizTiming || quizTiming();
      let expectedSelection = selectedBefore;
      const unchanged = () =>
        stillCurrent() &&
        selection() === expectedSelection &&
        options.every(
          (option) =>
            option.control.isConnected &&
            option.label.isConnected &&
            visible(option.label) &&
            !unavailable(option.control),
        );
      // Use the same pacing as chapter practice. Revalidate after every short wait:
      // stop, navigation, a replaced control, or a user's edit cancels pending clicks.
      const waitForAction = async (milliseconds) => {
        const until = performance.now() + milliseconds;
        while (performance.now() < until) {
          if (!unchanged()) return false;
          await pause(Math.min(250, Math.ceil(until - performance.now())));
        }
        return unchanged();
      };
      notify("selecting");
      if (!(await waitForAction(timing.question))) return;
      let clicked = false;
      for (const option of options) {
        const desired = keys.includes(option.key);
        if (option.selected() === desired) continue;
        if (clicked && !(await waitForAction(timing.option))) return;
        if (
          !unchanged() ||
          !visible(option.clickTarget) ||
          unavailable(option.clickTarget)
        )
          return;
        option.clickTarget.click();
        expectedSelection = selection();
        clicked = true;
        if (option.selected() !== desired) {
          notify("unmatched");
          return;
        }
      }
      notify("before-submit");
      if (!(await waitForAction(timing.submit))) return;
      if (
        !unchanged() ||
        options.some(
          (option) => option.selected() !== keys.includes(option.key),
        )
      ) {
        notify("unmatched");
        return;
      }
      beginVideoSubmission(question, attempt, null);
      notify("submitted");
      question.submit.click();
    } catch {
      if (stillCurrent()) notify("api-error");
    } finally {
      if (videoQuizRequest === run) videoQuizRequest = null;
    }
  }

  function rememberVideoQuestion(video, question) {
    const current = videoQuestionStates.get(video);
    if (
      current?.open &&
      (current.signature === question.signature ||
        (current.box === question.box && !current.proceeded))
    )
      return current;
    stopVideoFeedbackWatch(current);
    const attempt = {
      box: question.box,
      signature: question.signature,
      open: true,
      generation: -1,
      tried: new Set(),
      playbackTime: video.currentTime,
      generationAtOpen: videoQuizGeneration,
      closedAt: 0,
    };
    videoQuestionStates.set(video, attempt);
    return attempt;
  }

  // A manual answer and Continue can occur before the next player scan.
  document.addEventListener(
    "click",
    (event) => {
      const video = localActiveVideo;
      if (
        !configured ||
        !enabled ||
        !videoAutomationAllowed() ||
        !video ||
        video.ended ||
        !visible(video) ||
        !event.target?.closest(
          'label,input,li,button,a,[role="button"],' +
            VIDEO_OPTION_ROW +
            "," +
            VIDEO_OPTION_ICON,
        )
      )
        return;
      const question = videoQuestion(video);
      if (question?.box.contains(event.target))
        rememberVideoQuestion(video, question);
    },
    true,
  );

  const videoRollbackSeconds = 5;
  const videoRollbackWindow = 8000;

  function checkVideoRollback(video, id, attempt) {
    if (
      !attempt.closedAt ||
      attempt.generationAtOpen !== videoQuizGeneration ||
      Date.now() - attempt.closedAt > videoRollbackWindow ||
      !visible(video) ||
      !Number.isFinite(video.currentTime) ||
      !(attempt.playbackTime - video.currentTime >= videoRollbackSeconds)
    )
      return false;
    // Send a stable fingerprint, without sending the text of the question.
    let checkpoint = 0;
    for (let index = 0; index < attempt.signature.length; index++)
      checkpoint =
        (Math.imul(checkpoint, 31) + attempt.signature.charCodeAt(index)) | 0;
    attempt.closedAt = 0;
    send({
      type: "VIDEO_QUESTION",
      id,
      phase: "rollback",
      generation: videoQuizGeneration,
      checkpoint,
    });
    return true;
  }

  function refreshAfterVideoRollback(data, video) {
    if (
      !videoAutomationAllowed() ||
      moving ||
      quizRun ||
      data.generation !== videoQuizGeneration ||
      !Number.isInteger(data.checkpoint) ||
      !video.visible ||
      video.ended
    )
      return;
    const frameOrder = playerFrameOrder(video.source);
    if (!frameOrder) return;
    const entry = JSON.stringify([
      quizContext(),
      frameOrder,
      video.order ?? 0,
      data.checkpoint,
    ]);
    const key = "cx-autoplay-video-rollback-v1";
    try {
      const seen = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (seen.includes(entry)) {
        status("同一视频弹题刷新后仍回退，请检查播放器");
        return;
      }
      sessionStorage.setItem(key, JSON.stringify([...seen.slice(-49), entry]));
    } catch {
      status("检测到弹题后回退，请手动刷新当前页");
      return;
    }
    status("检测到弹题后视频回退，正在刷新当前页…");
    location.reload();
  }

  function handleVideoQuestions() {
    if (videoQuizRequest && !videoQuestionIsCurrent(videoQuizRequest))
      cancelVideoQuestion();
    const video = localActiveVideo;
    if (
      !configured ||
      !enabled ||
      !videoAutomationAllowed() ||
      !video ||
      video.tagName === "AUDIO" ||
      video.ended ||
      !video.isConnected
    )
      return;
    const id = [...localVideos].find(([, element]) => element === video)?.[0];
    if (!id) return;
    const question = videoQuestion(video);
    let attempt = videoQuestionStates.get(video);
    const notify = (phase) => send({ type: "VIDEO_QUESTION", id, phase });
    if (!question) {
      if (attempt?.open) {
        stopVideoFeedbackWatch(attempt);
        attempt.open = false;
        attempt.closedAt = Date.now();
        if (checkVideoRollback(video, id, attempt)) return;
        notify("closed");
        if (video.paused) command({ type: "PLAY", id });
      } else if (attempt) checkVideoRollback(video, id, attempt);
      return;
    }
    attempt = rememberVideoQuestion(video, question);
    const feedback = videoQuestionFeedback(question);
    if (feedback?.result === "correct") {
      stopVideoFeedbackWatch(attempt);
      if (
        videoQuizMode !== "copy" &&
        question.proceed &&
        !unavailable(question.proceed) &&
        attempt.proceeded !== question.proceed
      ) {
        attempt.proceeded = question.proceed;
        question.proceed.click();
      }
      return;
    }
    if (attempt.selecting || attempt.waiting || attempt.wrongReported) return;
    const submission = attempt.submission;
    if (submission && !feedback) submission.previousWrong = null;
    // Some players retain the same wrong message without touching its DOM.
    // Retry only after a stable, enabled submit state with our submitted choice
    // still selected. This is a bounded retry of a retained wrong verdict,
    // never an assumption that an absent verdict means wrong.
    const readyWrong =
      submission &&
      feedback?.result === "wrong" &&
      question.submit &&
      !unavailable(question.submit) &&
      question.options.filter((option) => option.selected()).length === 1 &&
      question.options[submission.choice]?.selected();
    if (submission) {
      if (!readyWrong) submission.readySince = 0;
      else if (!submission.readySince) submission.readySince = Date.now();
    }
    const retainedWrong =
      readyWrong &&
      Date.now() - submission.time >= 3000 &&
      Date.now() - submission.readySince >= 1500;
    const previousWrong = submission?.previousWrong;
    const freshWrong =
      !submission?.consumed &&
      feedback?.result === "wrong" &&
      (!previousWrong ||
        submission?.feedbackUpdated ||
        retainedWrong ||
        previousWrong.node !== feedback.node ||
        previousWrong.content !== feedback.content ||
        previousWrong.text !== feedback.text);
    if (freshWrong) {
      attempt.wrongReported = true;
      stopVideoFeedbackWatch(attempt);
      notify("wrong");
      return;
    }
    if (submission) {
      if (Date.now() - submission.time > 15000) {
        stopVideoFeedbackWatch(attempt);
        attempt.waiting = true;
        notify("waiting");
      }
      return;
    }
    if (
      videoQuizMode === "video" &&
      question.skip &&
      !unavailable(question.skip)
    ) {
      if (!attempt.skipped) {
        attempt.skipped = true;
        question.skip.click();
      }
      return;
    }
    if (attempt.generation === videoQuizGeneration) return;
    if (videoQuizMode !== "automatic") {
      attempt.generation = videoQuizGeneration;
      notify("manual");
      return;
    }
    if (!isAllowedStudyPractice(document, question.box)) {
      attempt.generation = videoQuizGeneration;
      notify("manual");
      return;
    }
    if (
      !question.submit ||
      videoQuizRequest ||
      (question.kind === "multiple" && unavailable(question.submit))
    )
      return;
    attempt.generation = videoQuizGeneration;
    if (["multiple", "single", "judge"].includes(question.kind))
      void answerMultipleVideoQuestion(video, id, question, attempt);
    else notify("unmatched");
  }

  // Only public service capabilities travel in course frames; upstream keys stay on the server.
  const defaultStudyMode = "automatic";
  const defaultQuizAutoSubmit = true;
  const defaultQuizMinimumRate = 100;
  const availableStudyModes = ["video", "copy", "automatic"];
  const studyModeKey = "quiz-study-mode-" + COURSE_ID;
  const previousAutoQuiz = controllerPage
    ? GM_getValue("api-quiz-" + COURSE_ID, null)
    : null;
  const savedStudyMode = controllerPage
    ? GM_getValue(studyModeKey, null)
    : "video";
  let studyMode = availableStudyModes.includes(savedStudyMode)
    ? savedStudyMode
    : previousAutoQuiz === false
      ? "video"
      : defaultStudyMode;
  let autoQuiz = studyMode === "automatic";
  const videoQuizModeKey = "video-quiz-mode-" + COURSE_ID;
  videoQuizMode = controllerPage
    ? GM_getValue(videoQuizModeKey, studyMode)
    : "video";
  if (!availableStudyModes.includes(videoQuizMode)) videoQuizMode = "copy";
  const wrongAnswerActionKey = "quiz-wrong-action-" + COURSE_ID;
  let wrongAnswerAction =
    controllerPage && GM_getValue(wrongAnswerActionKey, "correct") === "next"
      ? "next"
      : "correct";
  const quizAutoSubmitKey = "quiz-auto-submit-" + COURSE_ID;
  const quizMinimumRateKey = "quiz-minimum-rate-" + COURSE_ID;
  const isQuizMinimumRate = (value) =>
    Number.isInteger(value) && value >= 1 && value <= 100;
  let quizAutoSubmit =
    controllerPage &&
    GM_getValue(quizAutoSubmitKey, defaultQuizAutoSubmit) === true;
  const savedQuizMinimumRate = controllerPage
    ? Number(GM_getValue(quizMinimumRateKey, defaultQuizMinimumRate))
    : defaultQuizMinimumRate;
  let quizMinimumRate = isQuizMinimumRate(savedQuizMinimumRate)
    ? savedQuizMinimumRate
    : defaultQuizMinimumRate;
  let copyQuizContext = "";
  let quizRun = null;
  let quizFailureContext = "";
  let renderQuizMode = () => {};
  let renderQuizAnswers = () => {};
  const quizRPCs = new Map();
  let workerSheet = null;
  let workerRetry = null;
  function quizTiming(overrides = {}) {
    const read = (key, fallback, min) => {
      const value = Number(courseSetting(key, fallback));
      return Math.round(
        Math.max(min, Math.min(60, Number.isFinite(value) ? value : fallback)) *
          1000,
      );
    };
    const safe = (name, key, fallback, min) =>
      Number.isFinite(overrides[name])
        ? Math.round(Math.max(min * 1000, Math.min(60000, overrides[name])))
        : read(key, fallback, min);
    return {
      option: safe("option", "quiz-option-seconds", 2, 1),
      question: safe("question", "quiz-question-seconds", 5, 1),
      submit: safe("submit", "quiz-submit-seconds", 10, 3),
    };
  }

  function quizVerificationRequired() {
    const body = document.body;
    if (!body) return false;
    const text = body.innerText || "";
    return (
      (/(?:\[?9010\]?|操作异常)/.test(text) &&
        /验证码|图片.*验证/.test(text)) ||
      [
        ...document.querySelectorAll(
          '#verifyCodeWin,#verifyCodeTipWin,[role="dialog"],[role="alertdialog"]',
        ),
      ].some((node) => visible(node) && /验证码/.test(cleanText(node)))
    );
  }

  function isAllowedStudyPractice(doc, scope = null) {
    const route = doc.location;
    if (
      !route ||
      !validOrigin(route.origin) ||
      /\/(?:exam|exam-ans)(?:\/|$)/i.test(route.pathname) ||
      (doc.defaultView === doc.defaultView?.top &&
        recognizeStudyAssessment(route))
    )
      return false;
    const policySelector =
      "[data-practice-policy],.practice-notice,.practice-instructions,.practice-policy," +
      '[data-practice-mode="ungraded"][data-assistance-allowed]';
    const readPolicy = (root) => {
      if (!root) return null;
      const policies = [...root.querySelectorAll(policySelector)];
      if (root.matches?.(policySelector)) policies.unshift(root);
      let allowed = false;
      for (const policy of policies) {
        if (
          !visible(policy) ||
          policy.closest(
            "aside,nav,.questionLi,.TiMu,[data-question-text],.stem",
          )
        )
          continue;
        const label = cleanText(policy).replace(/\s+/g, "");
        if (
          policy.getAttribute("data-assistance-allowed") === "false" ||
          policy.getAttribute("data-practice-mode") === "graded" ||
          /(?:禁止|不允许|不得|不可|严禁).{0,16}(?:辅助|AI|人工智能|答题工具)|独立作答|计入总评|计入成绩/i.test(
            label.replace(/不计入(?:总评|成绩)/g, ""),
          )
        )
          return false;
        if (label.length > 220) continue;
        allowed ||=
          (policy.getAttribute("data-practice-mode") === "ungraded" &&
            policy.getAttribute("data-assistance-allowed") === "true") ||
          (/不计分|不计入(?:成绩|总评)/.test(label) &&
            /允许(?:使用)?(?:AI|人工智能|答题工具|辅助工具)/i.test(label));
      }
      return allowed || null;
    };
    if (scope) return readPolicy(doc) !== false && readPolicy(scope) === true;
    const attachments =
      ".ans-attach-ct,[data-practice-policy],[data-practice-mode]";
    const quizRoots = new Set(
      [
        ...doc.querySelectorAll(
          ".TiMu,.questionLi,.Zy_TItle,.mark_table,.testPaper",
        ),
      ]
        .filter(
          (question) =>
            visible(question) && !question.closest(videoQuizBoxSelector),
        )
        .map((question) => question.closest(attachments))
        .filter(Boolean),
    );
    if (quizRoots.size > 1) return false;
    const documentPolicy = readPolicy(doc);
    if (documentPolicy === false) return false;
    const pagePolicy = quizRoots.size
      ? readPolicy(quizRoots.values().next().value)
      : documentPolicy;
    if (pagePolicy !== null) return pagePolicy;
    try {
      const frame = doc.defaultView?.frameElement;
      const container = frame?.closest(attachments);
      return readPolicy(container) === true;
    } catch {
      return false;
    }
  }
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const cleanText = (element) =>
    (element?.innerText || element?.textContent || "").trim();
  const quizContext = () => {
    const params = new URL(location.href).searchParams;
    return (
      COURSE_ID +
      ":" +
      (params.get("chapterId") || params.get("chapterid") || location.pathname)
    );
  };
  const legacyCheckpointKey = "quiz-checkpoint-" + COURSE_ID;
  const checkpointKey = "quiz-checkpoint-v2-" + quizContext();
  // Read the context dynamically: the study page may change chapter without a reload.
  const currentCheckpointKey = () => "quiz-checkpoint-v2-" + quizContext();

  function savedQuizCheckpoint() {
    let checkpoint = GM_getValue(currentCheckpointKey(), null);
    if (!checkpoint) {
      const old = GM_getValue(legacyCheckpointKey, null);
      if (old?.context === quizContext() && old.expires > Date.now()) {
        checkpoint = { ...old, migrated: true };
        GM_setValue(currentCheckpointKey(), checkpoint);
      }
    }
    return /^(submitted|retry|review|api)$/.test(checkpoint?.stage) &&
      checkpoint.context === quizContext() &&
      checkpoint.expires > Date.now()
      ? checkpoint
      : null;
  }

  function clearQuizCheckpoint() {
    GM_setValue(currentCheckpointKey(), null);
    if (GM_getValue(legacyCheckpointKey, null)?.context === quizContext())
      GM_setValue(legacyCheckpointKey, null);
  }

  const leaseOwner = prefix;
  const leaseKey = "course-executor-v1-" + COURSE_ID;
  let frameLease = null,
    acquiringLease = null,
    runIntent = false,
    unlockBrowserLease = null;
  const leaseDuration = 120000;
  let leaseWaitReason = "",
    leaseWaitVisible = false;
  function leaseUnavailableMessage() {
    let holder;
    try {
      holder = GM_getValue(leaseKey, null);
    } catch {
      return "执行权存储读取失败，已暂停；请检查脚本管理器后重试，不代表另有页面运行";
    }
    if (
      holder?.owner &&
      holder.owner !== leaseOwner &&
      holder.expires > Date.now()
    ) {
      const seconds = Math.max(
        1,
        Math.ceil((holder.expires - Date.now()) / 1000),
      );
      return (
        "课程执行权记录尚未到期（约 " +
        seconds +
        " 秒）；可能是其他页面或上次关闭遗留，请稍后点击开启连播重试"
      );
    }
    if (leaseWaitReason === "storage_error")
      return "执行权存储读取失败，已暂停；请检查脚本管理器后重试，不代表另有页面运行";
    if (leaseWaitReason === "browser_busy")
      return "当前浏览器有页面持有本课程操作锁；请暂停该页后重试";
    return "执行权记录已释放或过期；点击开启连播重新确认，不会自动抢占其他页面";
  }
  function showLeaseUnavailable() {
    leaseWaitVisible = true;
    status(leaseUnavailableMessage(), "lease_wait");
  }
  function executorOwned() {
    const key = controllerPage ? leaseKey : frameLease?.key;
    const token = controllerPage ? leaseOwner : frameLease?.owner;
    if (!key || !token) return false;
    let lease;
    try {
      lease = GM_getValue(key, null);
    } catch {
      return false;
    }
    if (lease?.owner !== token) return false;
    // A delayed heartbeat is not a transfer. Renew only our own token, never another holder's.
    // Native Web Locks continue to fence same-origin pages while timers are throttled.
    if (
      controllerPage &&
      (enabled || quizRun || acquiringLease) &&
      lease.expires <= Date.now()
    ) {
      GM_setValue(key, { owner: token, expires: Date.now() + leaseDuration });
      lease = GM_getValue(key, null);
    }
    if (lease?.owner !== token) return false;
    // An iframe may still see an older GM cache entry. A fresh CONFIG from the
    // already validated top-window source can attest renewal of the SAME owner.
    // Never use this to override a foreign owner or a released/null lease.
    const attestedExpiry =
      !controllerPage &&
      frameLease?.key === key &&
      frameLease.owner === token &&
      Number.isFinite(frameLease.expires) &&
      frameLease.expires <= Date.now() + leaseDuration + 5000
        ? frameLease.expires
        : 0;
    return Math.max(Number(lease.expires) || 0, attestedExpiry) > Date.now();
  }
  async function acquireExecutor() {
    if (!controllerPage) return executorOwned();
    if (executorOwned()) return true;
    leaseWaitReason = "";
    if (acquiringLease) return acquiringLease;
    acquiringLease = (async () => {
      if (navigator.locks?.request && !unlockBrowserLease) {
        const obtained = await new Promise((resolve) => {
          navigator.locks
            .request(
              leaseKey,
              { mode: "exclusive", ifAvailable: true },
              async (lock) => {
                if (!lock) {
                  resolve(false);
                  return;
                }
                await new Promise((release) => {
                  unlockBrowserLease = release;
                  resolve(true);
                });
              },
            )
            .catch(() => resolve(false));
        });
        if (!obtained) {
          leaseWaitReason = "browser_busy";
          return false;
        }
      }
      let owned = false;
      try {
        if (typeof managerStorage !== "undefined" && managerStorage)
          await managerStorage.refresh(leaseKey);
        const previous = GM_getValue(leaseKey, null);
        if (
          !(previous?.expires > Date.now() && previous.owner !== leaseOwner)
        ) {
          await GM_setValue(leaseKey, {
            owner: leaseOwner,
            expires: Date.now() + leaseDuration,
          });
          await pause(350);
          if (typeof managerStorage !== "undefined" && managerStorage)
            await managerStorage.refresh(leaseKey);
          owned = executorOwned();
        } else leaseWaitReason = "storage_busy";
      } catch {
        leaseWaitReason = "storage_error"; /* Never grant on storage failure. */
      }
      if (!owned) {
        unlockBrowserLease?.();
        unlockBrowserLease = null;
      }
      if (owned) {
        leaseWaitReason = "";
        leaseWaitVisible = false;
      }
      return owned;
    })().finally(() => {
      acquiringLease = null;
    });
    return acquiringLease;
  }
  function releaseExecutor() {
    try {
      if (controllerPage && GM_getValue(leaseKey, null)?.owner === leaseOwner)
        GM_setValue(leaseKey, null);
    } catch {
      leaseWaitReason = "storage_error";
    } finally {
      unlockBrowserLease?.();
      unlockBrowserLease = null;
    }
  }
  function requireExecutor() {
    if (executorOwned()) return;
    const key = controllerPage ? leaseKey : frameLease?.key;
    const token = controllerPage ? leaseOwner : frameLease?.owner;
    const holder = key && GM_getValue(key, null);
    if (
      holder?.owner &&
      token &&
      holder.owner !== token &&
      holder.expires > Date.now()
    )
      throw new Error(
        "同一课程已由另一标签页执行；本页只读，请停止另一页后继续",
      );
    throw new Error(
      "执行锁续期未确认，填写已暂停且不会提交；请回到当前页复用已保存答案继续核对",
    );
  }
  function leaseTick() {
    if (!controllerPage) return;
    // Paused/error/read-only pages must not keep renewing a course lock forever.
    // A quiz or an acquisition in flight retains its fence even when playback is paused.
    if (!enabled && !quizRun && !acquiringLease) {
      releaseExecutor();
      if (leaseWaitVisible) {
        if (leaseWaitReason !== "storage_error") leaseWaitReason = "";
        status(leaseUnavailableMessage(), "lease_wait");
      }
      return;
    }
    if (executorOwned()) {
      GM_setValue(leaseKey, {
        owner: leaseOwner,
        expires: Date.now() + leaseDuration,
      });
      broadcastPlayback();
      return;
    }
    if (enabled || quizRun) {
      unlockBrowserLease?.();
      unlockBrowserLease = null;
      enabled = false;
      cancelVideoQuestion();
      if (quizRun)
        stopQuiz("执行权已转移，本页已暂停，未发出的操作已取消", true);
      for (const media of localVideos.values())
        if (!media.paused) media.pause();
      broadcastPlayback();
      renderButton();
      const holder = GM_getValue(leaseKey, null);
      status(
        holder?.owner &&
          holder.owner !== leaseOwner &&
          holder.expires > Date.now()
          ? "课程执行权记录已转移；本页已暂停，请核对其他课程页面或等待记录到期"
          : "课程执行权暂不可用，已暂停；点击开启连播可重新确认，不代表另有页面在运行",
      );
    }
  }
  let resumeAfterPageRestore = false;
  window.addEventListener("pagehide", (event) => {
    resumeAfterPageRestore =
      event.persisted && controllerPage && enabled && !quizRun;
    releaseExecutor();
  });
  document.addEventListener("visibilitychange", () => {
    if (controllerPage && !document.hidden) leaseTick();
  });

  function normalizeChoice(text) {
    text = String(text).trim();
    if (/^(?:正确|对|是|√|true|1)$/i.test(text)) return "对";
    if (/^(?:错误|错|否|×|false|0)$/i.test(text)) return "错";
    return /^[A-H]$/i.test(text) ? text.toUpperCase() : null;
  }

  function displayedCopy(element) {
    const copy = element.cloneNode(true);
    const originals = [element, ...element.querySelectorAll("*")];
    const clones = [copy, ...copy.querySelectorAll("*")];
    for (let index = originals.length - 1; index > 0; index--) {
      const original = originals[index];
      const style =
        original.ownerDocument.defaultView.getComputedStyle(original);
      if (
        original.hidden ||
        original.matches(
          'script,style,template,noscript,[aria-hidden="true"]',
        ) ||
        style.display === "none" ||
        /^(hidden|collapse)$/.test(style.visibility)
      )
        clones[index].remove();
    }
    return copy;
  }

  function structuredOption(element) {
    if (!element) return null;
    const copy = displayedCopy(element);
    copy
      .querySelectorAll('input,button,[aria-hidden="true"]')
      .forEach((node) => node.remove());
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    let first;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeValue.replace(/[\s\u200b-\u200d\ufeff]+/g, "")) {
        first = node;
        break;
      }
    }
    if (!first) return null;
    // Only a separate letter node is an option marker. A股/B超/C语言 are answer content.
    const marker = /^\(?([A-H])(?:[.、:)]|\))?$/.exec(
      first.nodeValue.normalize("NFKC").trim(),
    );
    if (!marker) return null;
    first.nodeValue = "";
    const text = cleanText(copy)
      .replace(/^\s*[.、:)]\s*/, "")
      .trim();
    return text ? { key: marker[1], text } : null;
  }

  const normalizeBlank = (value) =>
    String(value)
      .normalize("NFC")
      .replace(/[\u200b-\u200d\ufeff]/g, "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const optionBody = (option) =>
    option.content
      ? normalizeBlank(option.content).normalize("NFKC")
      : normalizeBlank(option.text || "")
          .normalize("NFKC")
          .replace(/^\(?[A-H](?:[.、:)]\s*|\s+|$)/i, "")
          .trim();

  function optionTextContainer(input, question) {
    const closest = input.closest("label,li,.answerOption,.option");
    const linked =
      input.id &&
      [...question.querySelectorAll("label")].find(
        (label) => label.htmlFor === input.id,
      );
    const candidates = [closest, linked];
    for (
      let element = input.parentElement;
      element && element !== question;
      element = element.parentElement
    ) {
      // Never merge adjacent choices, or the question stem, into one option.
      if (
        element.querySelectorAll('input[type="radio"],input[type="checkbox"]')
          .length > 1
      )
        break;
      candidates.push(element);
    }
    return (
      candidates.find(
        (element) =>
          element &&
          element !== question &&
          element.querySelectorAll('input[type="radio"],input[type="checkbox"]')
            .length <= 1 &&
          (optionBody({
            text: cleanText(element),
            content: structuredOption(element)?.text,
          }) ||
            element.querySelector('img,canvas,svg,math,[role="img"]')),
      ) ||
      closest ||
      linked ||
      input.parentElement
    );
  }

  function questionStem(node) {
    // Selector lists use document order, so an earlier .tit number must not win.
    for (const selector of [
      "[data-question-text]",
      ".question-title,.stem",
      "h3,h4",
      ".Zy_TItle",
      ".mark_name",
      ".tit",
    ]) {
      const candidates = [...node.querySelectorAll(selector)];
      if (selector === "[data-question-text]" && node.matches(selector))
        candidates.unshift(node);
      for (const candidate of candidates) {
        const optionParent = candidate.closest(
          'li,label,.answerOption,.option,[role="radio"],[role="checkbox"]',
        );
        if (
          !visible(candidate) ||
          (optionParent &&
            optionParent !== node &&
            node.contains(optionParent)) ||
          [
            ...candidate.querySelectorAll(
              'input[type="radio"],input[type="checkbox"],.Zy_ulTop,.Zy_ulBottom,.mark_letter',
            ),
          ].some((element) => !element.closest(questionEditorNoise))
        )
          continue;
        const copy = displayedCopy(candidate);
        removeQuestionEditorNoise(copy, true);
        // Scores are display metadata; remove only a complete labelled numeric score node.
        for (const element of [
          ...copy.querySelectorAll("span,small,em,b,i,div,p"),
        ].reverse()) {
          if (
            /^(?:本题)?(?:得分|满分|分值|评分)\s*[:：]\s*\d+(?:\.\d+)?\s*分?\s*$/.test(
              cleanText(element),
            )
          )
            element.remove();
        }
        const text =
          candidate.getAttribute("data-question-text")?.trim() ||
          cleanText(copy);
        const meaningful = correctionStem(text);
        if (meaningful && !headingMetadataOnly(meaningful)) return text;
      }
    }
    return "";
  }

  const questionEditorNoise =
    ".edui-toolbar,.edui-editor-toolbarbox,.edui-editor-toolbarboxouter," +
    '.edui-editor-iframeholder,.cke_top,.cke_bottom,.tox-editor-header,.tox-toolbar,[role="toolbar"]';

  function removeQuestionEditorNoise(copy, stem = false) {
    copy
      .querySelectorAll(questionEditorNoise)
      .forEach((element) => element.remove());
    if (stem)
      copy
        .querySelectorAll(
          'input,textarea,select,button,[contenteditable="true"]',
        )
        .forEach((element) => element.remove());
    return copy;
  }

  const encodedFontName =
    /(?:^|[-_])(?:cx[-_]?)?secret(?:[-_]?font)?(?:$|[-_])/i;

  function hasEncodedFont(question) {
    const selector = '.font-cxsecret,[class*="cxsecret" i]';
    if (
      question.closest(selector) ||
      [...question.querySelectorAll(selector)].some(visible)
    )
      return true;
    for (const paragraph of [
      question,
      ...question.querySelectorAll("p,span,label,li,h3,h4,div"),
    ]) {
      if (
        !visible(paragraph) ||
        ![...paragraph.childNodes].some(
          (node) =>
            node.nodeType === 3 && /\p{Script=Han}/u.test(node.textContent),
        )
      )
        continue;
      const families = getComputedStyle(paragraph).fontFamily.split(",");
      if (
        families.some((family) =>
          encodedFontName.test(family.trim().replace(/["']/g, "")),
        )
      )
        return true;
    }
    return false;
  }

  function blankControls(node) {
    const controls = [];
    for (const element of node.querySelectorAll(
      'input,textarea,[contenteditable="true"],iframe',
    )) {
      if (
        !visible(element) ||
        unavailable(element) ||
        element.readOnly ||
        element.closest(
          '.edui-toolbar,.edui-editor-toolbarbox,.edui-editor-toolbarboxouter,.cke_top,[role="toolbar"]',
        )
      )
        continue;
      if (
        element.matches("input") &&
        !["text", "search", ""].includes(element.getAttribute("type") || "")
      )
        continue;
      if (
        element.matches('[contenteditable="true"]') &&
        element.parentElement?.closest('[contenteditable="true"]')
      )
        continue;
      if (element.tagName === "IFRAME") {
        try {
          const doc = element.contentDocument;
          const body = doc?.body;
          if (body && (body.isContentEditable || doc.designMode === "on"))
            controls.push({ element: body, frame: element });
        } catch {
          /* Cross-origin editors cannot be filled reliably. */
        }
      } else controls.push({ element });
    }
    return controls;
  }

  const blankValue = (control) =>
    control.element.matches("input,textarea")
      ? control.element.value
      : cleanText(control.element);

  function writeBlank(control, text) {
    const element = control.element;
    const view = element.ownerDocument.defaultView;
    element.focus();
    const before = new view.InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      inputType: "insertText",
      data: text,
    });
    if (!element.dispatchEvent(before))
      throw new Error("填空编辑器拒绝输入，请核对该题");
    if (element.matches("input,textarea")) {
      const prototype =
        element.tagName === "TEXTAREA"
          ? view.HTMLTextAreaElement.prototype
          : view.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, "value").set.call(
        element,
        text,
      );
    } else {
      // Existing UEditor instances synchronize their own hidden form field on content changes.
      // Never create an editor or write its hidden storage directly.
      const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
      const editor = Object.values(page.UE?.instants || {}).find(
        (instance) =>
          instance &&
          (instance.body === element ||
            (control.frame &&
              (instance.iframe === control.frame ||
                instance.document === element.ownerDocument))) &&
          typeof instance.setContent === "function",
      );
      if (editor) {
        const escaped = element.ownerDocument.createElement("div");
        escaped.textContent = text;
        editor.setContent(escaped.innerHTML.replace(/\r?\n/g, "<br>"));
        editor.sync?.();
      } else element.textContent = text;
    }
    element.dispatchEvent(
      new view.InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: text,
      }),
    );
    element.dispatchEvent(new view.Event("change", { bubbles: true }));
    element.blur();
  }

  function questionKind(text) {
    const label = String(text || "")
      .normalize("NFKC")
      .trim()
      .match(
        /^(?:第?\s*\d+\s*(?:题\s*|[.、):：]\s*)?)?(?:\[\s*|【\s*|\(\s*)?(判断题|是非题|判断|多项选择题|多选题|多选|单项选择题|单选题|单选|填空题|填空)(?=\s|\]|】|\)|[：:、,.]|$)/,
      );
    if (!label) return "unsupported";
    return /判断|是非/.test(label[1])
      ? "judge"
      : /多/.test(label[1])
        ? "multiple"
        : /单/.test(label[1])
          ? "single"
          : "fill";
  }

  const questionContainers =
    ".TiMu,.questionLi,.question-item,.questionItem,.exam-question";
  const compoundType = /阅读理解|完[形型]填空|材料分析|综合题|组合题/;

  function questionKindForNode(node, text, stem, inputs) {
    const explicit =
      node.getAttribute("data-question-type") || node.getAttribute("data-type");
    const machineTypes = {
      single: "single",
      multiple: "multiple",
      judge: "judge",
      fill: "fill",
    };
    if (explicit && Object.hasOwn(machineTypes, explicit.toLowerCase()))
      return machineTypes[explicit.toLowerCase()];
    const types = [
      explicit,
      ...[
        ...node.querySelectorAll(
          "[data-question-type],.question-type,.questionType,.type-name",
        ),
      ]
        .filter(visible)
        .map(
          (element) =>
            element.getAttribute("data-question-type") || cleanText(element),
        ),
      stem,
      text,
    ]
      .map(questionKind)
      .filter((kind) => kind !== "unsupported");
    if (types.length)
      return types.every((kind) => kind === types[0])
        ? types[0]
        : "unsupported";
    if (!inputs.length || !stem || compoundType.test(text.slice(0, 80)))
      return "unsupported";
    if (inputs.every((input) => input.type === "checkbox")) return "multiple";
    if (!inputs.every((input) => input.type === "radio")) return "unsupported";
    const keys = inputs.map((input) => {
      const label = optionTextContainer(input, node);
      return normalizeChoice(
        optionBody({
          text: cleanText(label),
          content: structuredOption(label)?.text,
        }),
      );
    });
    return keys.length === 2 && keys.includes("对") && keys.includes("错")
      ? "judge"
      : "single";
  }

  function compoundQuestionParent(node) {
    const parent = node.parentElement?.closest(questionContainers);
    if (!parent) return null;
    const heading =
      parent.getAttribute("data-question-type") ||
      parent.querySelector(
        "[data-question-type],.question-type,.questionType,.type-name",
      )?.textContent ||
      (parent.innerText || parent.textContent || "").trim().slice(0, 80);
    return /^(?:第?\d+\s*(?:题|[.、）)])?)?\s*[\[【(（]?\s*(?:阅读理解|完[形型]填空|材料分析|综合题|组合题)/.test(
      heading.trim(),
    )
      ? parent
      : null;
  }

  function compoundQuestionStem(node) {
    const parent = compoundQuestionParent(node);
    if (!parent) return "";
    for (const material of parent.querySelectorAll(
      "[data-question-material],.question-material,.material-content,.reading-material,.passage",
    )) {
      if (
        !visible(material) ||
        material.closest(questionContainers) !== parent ||
        material.contains(node)
      )
        continue;
      const text = cleanText(
        removeQuestionEditorNoise(displayedCopy(material), true),
      );
      if (text) return text;
    }
    return "";
  }

  function describeQuestions() {
    return questionNodes().map((node, index) => {
      const text = cleanText(
        removeQuestionEditorNoise(displayedCopy(node)),
      ).slice(0, 14000);
      const localStem = questionStem(node);
      const parent = compoundQuestionParent(node);
      const material = compoundQuestionStem(node);
      const stem =
        material && localStem
          ? "材料：" + material + "\n小题：" + localStem
          : localStem;
      const inputs = [
        ...node.querySelectorAll('input[type="radio"],input[type="checkbox"]'),
      ].filter(
        (input) =>
          !input.disabled &&
          !unavailable(input) &&
          !input.closest(questionEditorNoise),
      );
      const groups = new Set(inputs.map((input) => input.name).filter(Boolean));
      const compound = Boolean(
        (parent && !material) ||
          groups.size > 1 ||
          (compoundType.test(
            node.getAttribute("data-question-type") || text.slice(0, 80),
          ) &&
            node.querySelector(questionContainers)),
      );
      const kind = compound
        ? "unsupported"
        : questionKindForNode(node, text, localStem, inputs);
      let options = inputs.map((input, position) => {
        const label = optionTextContainer(input, node);
        const labelText = cleanText(label).slice(0, 4000);
        const structured = structuredOption(label);
        const fromText =
          kind === "judge"
            ? /^(?:[A-B][.、\s]*)?(正确|错误|对|错|√|×)\s*$/.exec(
                labelText,
              )?.[1] ||
              /^(正确|错误|对|错|√|×)$/.exec(structured?.text || "")?.[1]
            : /^\s*([A-H])[.、．\s]/.exec(labelText)?.[1] || structured?.key;
        const value =
          kind === "judge"
            ? input.value
            : /^[A-H]$/i.test(input.value)
              ? input.value
              : "";
        const key =
          normalizeChoice(fromText || value) ||
          (kind !== "judge" && position < 8
            ? String.fromCharCode(65 + position)
            : null);
        return {
          key,
          text: labelText,
          content: structured?.text,
          input,
          label,
        };
      });
      if (!options.length) {
        // Some Chaoxing papers render clickable list options backed by one hidden answer field.
        // Read that field to verify the site's own click handling; never write hidden answer data.
        const fields = [
          ...node.querySelectorAll('input[type="hidden"]'),
        ].filter((input) =>
          /^answer(?:\d|[_-])/i.test(input.name || input.id || ""),
        );
        const field = fields.length === 1 ? fields[0] : null;
        const controls = [
          ...node.querySelectorAll(
            '.Zy_ulTop>li,.Zy_ulBottom>li,[role="radio"],[role="checkbox"]',
          ),
        ].filter((control) => visible(control) && !unavailable(control));
        options = controls.map((control) => {
          const text = cleanText(control).slice(0, 4000);
          const structured = structuredOption(control);
          const raw =
            kind === "judge"
              ? /^(?:[A-B][.、\s]*)?(正确|错误|对|错|√|×)\s*$/.exec(
                  text,
                )?.[1] ||
                /^(正确|错误|对|错|√|×)$/.exec(structured?.text || "")?.[1]
              : /^\s*([A-H])[.、．\s]/.exec(text)?.[1] || structured?.key;
          const key = normalizeChoice(
            raw || control.getAttribute("data-value"),
          );
          const input = {
            type: kind === "multiple" ? "checkbox" : "radio",
            get checked() {
              if (field) {
                const value = field.value.trim();
                return kind === "judge"
                  ? normalizeChoice(value) === key
                  : /^[A-H\s,，、]*$/i.test(value) &&
                      (value.toUpperCase().match(/[A-H]/g) || []).includes(key);
              }
              return (
                control.getAttribute("aria-checked") === "true" ||
                control.matches(".check_answer,.checked,.selected") ||
                Boolean(
                  control.querySelector('.check_answer,[aria-checked="true"]'),
                )
              );
            },
            click() {
              control.click();
            },
          };
          return {
            key,
            text,
            content: structured?.text,
            input,
            label: control,
          };
        });
      }
      const blanks = kind === "fill" ? blankControls(node) : [];
      return {
        id: "q" + (index + 1),
        text,
        stem,
        kind,
        node,
        options,
        blanks,
        blankCount: blanks.length,
      };
    });
  }

  const publicQuestions = (questions) =>
    questions.map((q) => ({
      id: q.id,
      text: q.text,
      stem: q.stem,
      kind: q.kind,
      options: q.options.map((o) => ({
        key: o.key,
        text: o.text,
        content: o.content,
      })),
      ...(q.kind === "fill" ? { blankCount: q.blankCount } : {}),
    }));
  const sheetSignature = (questions) =>
    JSON.stringify(
      publicQuestions(questions).map((question) =>
        question.kind === "fill"
          ? { ...question, text: question.stem }
          : question,
      ),
    );

  function actionControl(pattern, root = document) {
    return [
      ...root.querySelectorAll(
        'button,a,input[type="button"],input[type="submit"],[role="button"]',
      ),
    ].find(
      (element) =>
        visible(element) &&
        !unavailable(element) &&
        pattern.test(
          (cleanText(element) || element.value || "").replace(/\s+/g, ""),
        ),
    );
  }

  function retryControl() {
    const label =
      /^(?:重做|重新作答|重新答题|再做一次|重新测试|重试)(?:[（(]剩余[1-9]\d*次[）)])?$/;
    const control = actionControl(label);
    if (control) return control;
    const candidates = [...document.querySelectorAll("span,div")].filter(
      (element) =>
        visible(element) &&
        !unavailable(element) &&
        label.test(cleanText(element).replace(/\s+/g, "")),
    );
    return candidates.find(
      (element) =>
        !candidates.some(
          (other) => other !== element && element.contains(other),
        ),
    );
  }

  function quizPaging() {
    // A paginated paper must not be mistaken for the entire quiz.
    return Boolean(actionControl(/^(下一页|下一题|下页|Next)$/i));
  }

  function verifySheet(signature) {
    const questions = describeQuestions();
    if (
      !workerSheet ||
      workerSheet.signature !== signature ||
      sheetSignature(questions) !== signature
    )
      throw new Error("题目或选项已变化，已停止，请重新识别");
    verifyDeclaredQuestionCount(questions.length);
    return questions;
  }

  function verifyDeclaredQuestionCount(actual) {
    const counts = new Set();
    for (const element of document.querySelectorAll(
      "h1,h2,h3,h4,p,div,span,[data-question-count]",
    )) {
      if (
        !visible(element) ||
        element.closest(
          questionContainers +
            ',aside,nav,header,[role="dialog"],#kehang-study-platform',
        )
      )
        continue;
      const explicit = element.getAttribute("data-question-count");
      const match =
        /^(?:(?:试卷|本卷)?(?:题目(?:总数|数量|数)?|总题数|题数))\s*[：:]\s*(\d+)\s*(?:题)?(?:\s*(?:满分|总分)\s*[：:]\s*\d+(?:\.\d+)?\s*分?)?\s*$/.exec(
          cleanText(element),
        );
      if (!match && !/^\d+$/.test(explicit || "")) continue;
      const count = Number(match?.[1] ?? explicit);
      if (count > 0 && count <= 2000) counts.add(count);
    }
    if (counts.size > 1)
      throw new Error("页面显示的试卷总题数存在冲突，请检查题目区域");
    if (counts.size && !counts.has(actual))
      throw new Error(
        "平台标注 " +
          [...counts][0] +
          " 题，当前识别 " +
          actual +
          " 题，请检查分页或未识别的小题",
      );
  }

  function validateAnswers(questions, answers) {
    if (!Array.isArray(answers) || answers.length !== questions.length)
      throw new Error("答案数量与题目数量不一致，未提交");
    const map = new Map(answers.map((answer) => [answer.id, answer]));
    if (map.size !== questions.length) throw new Error("答案题号重复，未提交");
    return questions.map((question) => {
      const answer = map.get(question.id);
      if (question.kind === "fill") {
        const problem = blankAnswerProblem(question, answer);
        if (problem) throw new Error(problem + "，未提交");
        const values = answer.choices;
        return { question, values };
      }
      const keys = Array.isArray(answer?.choices)
        ? answer.choices.map(normalizeChoice)
        : [];
      const problem = choiceAnswerProblem(question, answer, keys);
      if (problem) throw new Error(problem + "，未提交");
      return { question, keys };
    });
  }

  function choiceAnswerProblem(
    question,
    answer,
    keys = Array.isArray(answer?.choices)
      ? answer.choices.map(normalizeChoice)
      : [],
  ) {
    const label = "第 " + question.id.slice(1) + " 题：";
    const available = question.options.map((option) => option.key);
    if (!answer) return label + "模型未返回该题答案";
    if (answer.formatProblem) return label + answer.formatProblem;
    if (answer.certain !== true) return label + "模型未确认答案";
    if (question.kind === "multiple" && keys.length < 2)
      return label + "多选题仅有一项建议，请核对";
    if (
      !keys.length ||
      keys.some((key) => !key || !available.includes(key)) ||
      new Set(keys).size !== keys.length ||
      (question.kind !== "multiple" && keys.length !== 1) ||
      question.kind === "unsupported" ||
      question.options.length < 2 ||
      new Set(available).size !== available.length ||
      available.some((key) => !key)
    )
      return label + "答案或选项无法匹配";
    return null;
  }

  function blankAnswerProblem(question, answer) {
    const label = "第 " + question.id.slice(1) + " 题：";
    if (!answer) return label + "模型未返回该题答案";
    if (answer.formatProblem) return label + answer.formatProblem;
    if (answer.certain !== true)
      return label + "模型未确认填空答案，请核对题目后补全";
    if (!Array.isArray(answer.choices))
      return label + "填空答案返回格式无法识别";
    if (!question.blankCount) return label + "无法读取填空编辑框";
    if (answer.choices.length !== question.blankCount)
      return (
        label +
        "页面有 " +
        question.blankCount +
        " 空，模型返回 " +
        answer.choices.length +
        " 项答案"
      );
    const empty = answer.choices.findIndex(
      (value) =>
        typeof value !== "string" ||
        !normalizeBlank(value) ||
        value.length > 10000,
    );
    return empty < 0 ? null : label + "第 " + (empty + 1) + " 空未返回有效文字";
  }

  function assessQuizAnswers(questions, answers) {
    const byId = new Map(answers.map((answer) => [answer.id, answer]));
    const confirmed = [],
      problems = [];
    for (const question of questions) {
      const answer = byId.get(question.id);
      const check =
        question.kind === "fill" ? blankAnswerProblem : choiceAnswerProblem;
      const message = check(question, answer);
      if (message)
        problems.push({ id: question.id, kind: question.kind, message });
      else confirmed.push(answer);
    }
    return { confirmed, problems, total: questions.length };
  }

  function quizSubmitHold(
    confirmed,
    total,
    allowed = quizAutoSubmit,
    minimum = quizMinimumRate,
  ) {
    if (!allowed) return "quiz_submit_disabled";
    return total > 0 && confirmed * 100 >= minimum * total
      ? null
      : "quiz_below_threshold";
  }

  function workerSubmitHold({ manualSubmit, submitCoverage } = {}) {
    if (!isAllowedStudyPractice(document)) return "practice_manual";
    if (manualSubmit === true) return null;
    const { confirmed, total } = submitCoverage || {};
    if (controllerPage) return quizSubmitHold(confirmed, total);
    const course = /^course-executor-v1-(\d+)$/.exec(
      frameLease?.key || "",
    )?.[1];
    if (!course) return "quiz_submit_disabled";
    const allowed =
      GM_getValue("quiz-auto-submit-" + course, defaultQuizAutoSubmit) === true;
    const saved = Number(
      GM_getValue("quiz-minimum-rate-" + course, defaultQuizMinimumRate),
    );
    return quizSubmitHold(
      confirmed,
      total,
      allowed,
      isQuizMinimumRate(saved) ? saved : defaultQuizMinimumRate,
    );
  }

  function quizRateText(confirmed, total) {
    const percent = total ? Math.floor((confirmed * 1000) / total) / 10 : 0;
    return (
      "确认可用 " +
      confirmed +
      "/" +
      total +
      " 题（" +
      percent +
      "%，门槛 " +
      quizMinimumRate +
      "%）"
    );
  }

  function pageAnswerCoverage(questions, selections) {
    const answers = selections.map((selection) => ({
      ...selection,
      certain: true,
    }));
    const { confirmed, total } = assessQuizAnswers(questions, answers);
    return { count: confirmed.length, total };
  }

  function normalizeApiAnswers(questions, answers) {
    if (!Array.isArray(answers)) throw new Error("API 答案不完整，未提交");
    const known = new Set(questions.map((question) => question.id));
    const ids = new Set(answers.map((answer) => answer?.id));
    if (
      ids.size !== answers.length ||
      answers.some((answer) => !known.has(answer?.id))
    )
      throw new Error("API 返回题号缺失、重复或不匹配，未提交");
    const byId = new Map(answers.map((answer) => [answer.id, answer]));
    return questions.map((question) => {
      const answer = byId.get(question.id);
      if (!answer)
        return {
          id: question.id,
          choices: [],
          certain: false,
          formatProblem: "模型未返回该题答案",
        };
      if (question.kind !== "fill") return normalizeApiChoice(question, answer);
      const asValues = (value) =>
        Array.isArray(value) && value.every((item) => typeof item === "string")
          ? value
          : typeof value === "string" && question.blankCount === 1
            ? [value]
            : null;
      const candidates = [
        answer.choices,
        answer.texts,
        answer.answer,
        answer.answers,
        answer.text,
      ]
        .map(asValues)
        .filter((value) => value?.length);
      if (
        candidates.some(
          (value) => JSON.stringify(value) !== JSON.stringify(candidates[0]),
        )
      )
        return {
          ...answer,
          choices: [],
          formatProblem: "填空返回了相互冲突的答案字段，请核对后补全",
        };
      const values = candidates[0];
      // A recognized shape is still uncertain unless the model explicitly confirmed it.
      return values ? { ...answer, choices: values } : answer;
    });
  }

  function normalizeApiChoice(question, answer) {
    const certain =
      typeof answer.certain === "string" &&
      /^(true|false)$/i.test(answer.certain.trim())
        ? answer.certain.trim().toLowerCase() === "true"
        : answer.certain;
    const canonical = (value) => normalizeBlank(value).normalize("NFKC");
    const available = question.options.map((option) => option.key);
    const parse = (value) => {
      if (Array.isArray(value)) {
        const parts = value.map(parse);
        return parts.every(Boolean) ? parts.flat() : null;
      }
      if (
        typeof value !== "string" &&
        !(question.kind === "judge" && typeof value === "boolean")
      )
        return null;
      const text = canonical(value);
      const direct = normalizeChoice(text);
      let keys = direct && available.includes(direct) ? [direct] : null;
      if (
        !keys &&
        question.kind !== "judge" &&
        /^[A-H](?:[A-H\s,、;/|]*[A-H])?$/i.test(text)
      )
        keys = text.toUpperCase().match(/[A-H]/g);
      const matches = question.options.filter((option) =>
        [option.content, option.text, optionBody(option)].some(
          (value) => value && canonical(value) === text,
        ),
      );
      if (
        matches.length > 1 ||
        (keys &&
          matches.length === 1 &&
          (keys.length !== 1 || keys[0] !== matches[0].key))
      )
        return null;
      return keys || (matches.length === 1 ? [matches[0].key] : null);
    };
    const fields = ["choices", "receivedChoices", "answer", "answers", "texts"];
    if (!fields.some((field) => answer[field] != null)) fields.push("text");
    const candidates = fields
      .map((field) => answer[field])
      .filter(
        (value) =>
          value != null &&
          value !== "" &&
          (!Array.isArray(value) || value.length),
      )
      .map(parse);
    if (!candidates.length && certain === false)
      return { ...answer, certain, choices: [] };
    const valid = (keys) =>
      keys?.length &&
      keys.every((key) => available.includes(key)) &&
      new Set(keys).size === keys.length &&
      (question.kind === "multiple" || keys.length === 1);
    if (!candidates.length || candidates.some((keys) => !valid(keys)))
      return {
        ...answer,
        certain,
        choices: [],
        receivedChoices: answer.receivedChoices ?? answer.choices,
        formatProblem: "选择答案格式无法匹配当前选项，已保留返回结果",
      };
    const sorted = (keys) => [...keys].sort().join(",");
    if (candidates.some((keys) => sorted(keys) !== sorted(candidates[0])))
      return {
        ...answer,
        certain,
        choices: [],
        receivedChoices: answer.receivedChoices ?? answer.choices,
        formatProblem: "返回的答案字段相互冲突，请核对原题",
      };
    const { formatProblem, receivedChoices, ...original } = answer;
    return { ...original, certain, choices: candidates[0] };
  }

  function checkWorkerRun(sheet, runId, readOnly = false) {
    requireExecutor();
    if (quizVerificationRequired())
      throw new Error("平台要求人工验证码，已暂停；请手动完成验证后继续");
    if (!localFeaturesAllowed()) throw new Error("请先阅读并同意用户协议");
    if (
      !sheet ||
      sheet !== workerSheet ||
      sheet.runId !== runId ||
      sheet.released ||
      (controllerPage && quizRun?.id !== runId)
    )
      throw new Error("自动测验已停止");
    if (location.href !== sheet.url)
      throw new Error("测验页面已变化，请重新识别");
    if (!readOnly && !isAllowedStudyPractice(document))
      throw new Error("当前测验需要手动作答，请在课程页面处理");
  }

  function quizAnswerPlan(questions, answers, draft) {
    if (draft) {
      const ids = new Set(answers.map((answer) => answer.id));
      questions = questions.filter((question) => ids.has(question.id));
    }
    return validateAnswers(questions, answers);
  }

  async function fillQuiz(
    signature,
    answers,
    runId,
    suppliedTiming,
    { draft = false, preserve = [] } = {},
  ) {
    const sheet = workerSheet;
    checkWorkerRun(sheet, runId);
    const questions = verifySheet(signature);
    const plan = quizAnswerPlan(questions, answers, draft).map(
      ({ question, keys, values }) => {
        if (question.kind === "fill") return { question, values };
        const radio = question.options.every(
          (option) => option.input.type === "radio",
        );
        const checks = question.options.every(
          (option) => option.input.type === "checkbox",
        );
        if (!(radio || checks) || (question.kind === "multiple" && !checks))
          throw new Error("题型控件不匹配，已停止");
        return { question, keys, checks };
      },
    );
    const timing = quizTiming(suppliedTiming);
    let nextClick = performance.now();
    const preserved = new Set(preserve);
    for (const { question, keys, checks, values } of plan) {
      if (preserved.has(question.id)) continue;
      nextClick = Math.max(nextClick, performance.now() + timing.question);
      if (question.kind === "fill") {
        for (const [index, control] of question.blanks.entries()) {
          if (
            normalizeBlank(blankValue(control)) ===
            normalizeBlank(values[index])
          )
            continue;
          const delay = nextClick - performance.now();
          if (delay > 0) await pause(Math.ceil(delay));
          checkWorkerRun(sheet, runId);
          if (
            !question.node.isConnected ||
            !control.element.isConnected ||
            control.frame?.isConnected === false
          )
            throw new Error("填空编辑器已重新加载，请重新识别");
          writeBlank(control, values[index]);
          nextClick = performance.now() + timing.option;
          send({
            type: "QUIZ_SELECTION",
            runId,
            selection: questionSelection(question),
          });
        }
        continue;
      }
      for (const option of question.options) {
        const wanted = keys.includes(option.key);
        if ((!checks && !wanted) || option.input.checked === wanted) continue;
        const delay = nextClick - performance.now();
        if (delay > 0) await pause(Math.ceil(delay));
        checkWorkerRun(sheet, runId);
        if (
          !question.node.isConnected ||
          !option.label?.isConnected ||
          option.input.isConnected === false
        )
          throw new Error("答题选项已重新加载，请重新识别");
        if (option.input.checked === wanted) continue;
        option.input.click();
        nextClick = performance.now() + timing.option;
        send({
          type: "QUIZ_SELECTION",
          runId,
          selection: questionSelection(question),
        });
      }
    }
    // Course controls can update the displayed choice before saving its value.
    await pause(timing.submit);
    checkWorkerRun(sheet, runId);
    for (let attempt = 0; ; attempt++) {
      try {
        const selections = checkSubmittedChoices(
          signature,
          answers,
          false,
          draft,
        );
        if (!draft) sheet.answers = answers;
        return { selections };
      } catch (error) {
        if (
          attempt >= 2 ||
          !/勾选与拟提交|填空内容与拟提交|页面记录与勾选/.test(error.message)
        )
          throw error;
        await pause(350);
        checkWorkerRun(sheet, runId);
      }
    }
  }

  const questionSelection = (question) => ({
    id: question.id,
    choices:
      question.kind === "fill"
        ? question.blanks.map(blankValue)
        : question.options
            .filter((option) => option.input.checked)
            .map((option) => option.key),
  });

  function checkStoredMultipleChoices(question, keys) {
    // Display letters and submitted values can be different after randomization.
    // Translate through each actual control; never rewrite the platform's fields.
    const native = question.options.every(
      (option) => option.input.tagName === "INPUT",
    );
    const codes = question.options.map((option) =>
      String(option.input.value || "")
        .trim()
        .toUpperCase(),
    );
    let expected = [...keys].sort().join(",");
    if (native) {
      // Opaque/numeric control values cannot be compared to a letter-only cache.
      // The checked controls have already been verified against the display keys.
      if (!codes.every((code) => /^[A-H]$/.test(code))) return;
      if (new Set(codes).size !== codes.length)
        throw new Error(
          "第 " + question.id.slice(1) + " 题的选项提交编码重复，请重新识别",
        );
      expected = question.options
        .filter((option) => keys.includes(option.key))
        .map((option) => String(option.input.value).trim().toUpperCase())
        .sort()
        .join(",");
    }
    const names = new Set(
      question.options
        .map((option) => option.input.name || "")
        .filter((name) => /^answercheck\d+$/i.test(name))
        .map((name) => name.replace(/^answercheck/i, "answer")),
    );
    const stored = [
      ...question.node.querySelectorAll('input[type="hidden"]'),
    ].filter((field) =>
      names.size
        ? names.has(field.name) || names.has(field.id)
        : /^answer(?:\d+|[_-]\d+)$/i.test(field.name) ||
          /^answer(?:\d+|[_-]\d+)$/i.test(field.id),
    );
    for (const field of stored) {
      const value = field.value.trim().toUpperCase();
      // Encoded caches are not display letters. Do not parse arbitrary text as A-H.
      if (!/^[A-H\s,，、;；|]*$/.test(value)) continue;
      const actual = (value.match(/[A-H]/g) || []).sort().join(",");
      if (actual !== expected)
        throw new Error(
          "第 " +
            question.id.slice(1) +
            " 题的页面记录与勾选不一致，请返回该题重新选择",
        );
    }
  }

  function checkSubmittedChoices(
    signature,
    answers,
    multiWarning = false,
    draft = false,
  ) {
    const questions = verifySheet(signature);
    const plan = quizAnswerPlan(questions, answers, draft);
    const selections = plan.map(({ question, keys, values }) => {
      const selected = questionSelection(question);
      if (question.kind === "fill") {
        if (
          selected.choices.length !== values.length ||
          selected.choices.some(
            (value, index) =>
              normalizeBlank(value) !== normalizeBlank(values[index]),
          )
        )
          throw new Error(
            "第 " +
              question.id.slice(1) +
              " 题的填空内容与拟提交答案不一致，请核对",
          );
        return selected;
      }
      const expected = [...keys].sort().join(",");
      const number = question.id.slice(1);
      if ([...selected.choices].sort().join(",") !== expected)
        throw new Error(
          "第 " + number + " 题的勾选与拟提交答案不一致，请返回该题核对",
        );
      if (question.kind === "multiple") {
        if (multiWarning && keys.length < 2)
          throw new Error(
            "第 " + number + " 题是多选题，目前只选了一项，请返回该题核对",
          );
        checkStoredMultipleChoices(question, keys);
      }
      return selected;
    });
    if (multiWarning) {
      const multi = plan.filter(({ question }) => question.kind === "multiple");
      const unaccounted = [
        ...document.querySelectorAll(
          'input[type="checkbox"],[role="checkbox"]',
        ),
      ].some(
        (control) =>
          visible(control) &&
          !unavailable(control) &&
          !multi.some(({ question }) => question.node.contains(control)),
      );
      if (!multi.length || unaccounted)
        throw new Error("页面还有无法核对的多选题，请取消弹窗并检查题目");
    }
    return draft ? questions.map(questionSelection) : selections;
  }

  // Match the prompt and both buttons inside the same small dialog. Plain div/span
  // dialogs occur both inside the paper and on an ancestor course page.
  function submissionDialog(retrying = false) {
    const clickable =
      'button,a,input[type="button"],input[type="submit"],[role="button"],[onclick]';
    const controls = clickable + ",span,div";
    const label = (el) =>
      String(el.value || el.textContent || "").replace(/\s+/g, "");
    const positive = /^(确定|确认|确认提交|确定提交|提交|交卷)$/;
    const warning =
      /^(?:您|你)?(?:还有|有)(?:尚未|未)(?:做完|完成|作答)的多选题[，,。]?\s*(?:确认|确定|是否)(?:要)?提交(?:吗|么)?[?？]?$/;
    const standard =
      /^(?:请问)?(?:您|你)?(?:是否|确认|确定)(?:要)?(?:提交(?:本次|当前|这份|所有|全部)?(?:章节测验|测验|试卷|作业|答案)?|交卷)(?:吗|么)?[?？]?$/;
    for (const button of document.querySelectorAll(controls)) {
      const buttonLabel = label(button);
      if (
        !positive.test(buttonLabel) ||
        !visible(button) ||
        unavailable(button) ||
        (!button.matches(clickable) && !/^(确定|确认)$/.test(buttonLabel))
      )
        continue;
      for (
        let box = button.parentElement;
        box && box !== document.body;
        box = box.parentElement
      ) {
        const text = box.textContent || "";
        if (text.length > 1000) break;
        if (!(retrying ? /重做/ : /提交|交卷/).test(text)) continue;
        const cancel = [...box.querySelectorAll(controls)].find(
          (el) => /^(取消|返回)$/.test(label(el)) && visible(el),
        );
        if (
          !cancel &&
          !box.matches(
            '[role="dialog"],dialog,.layui-layer,.popDiv,.confirmBox',
          )
        )
          continue;
        // Walk only the visible text outside the controls. The prompt itself can be “确认提交”.
        const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        let prompt = "";
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (
            (node.nodeValue || "").trim() &&
            !button.contains(node) &&
            !cancel?.contains(node) &&
            visible(node.parentElement)
          )
            prompt += node.nodeValue;
        }
        prompt = prompt
          .replace(/[\s×✕✖]/g, "")
          .replace(/^(?:提示|温馨提示|确认提示|系统提示)/, "");
        if (retrying) {
          if (
            cancel &&
            /^(?:之前|原有)(?:的)?答题内容(?:会|将)保留[，,。]?(?:确认|确定)重做[?？]?$/.test(
              prompt,
            )
          )
            return { button };
        } else {
          if (warning.test(prompt) && cancel)
            return { button, multiWarning: true };
          if (standard.test(prompt)) return { button, multiWarning: false };
        }
      }
    }
    return null;
  }

  function readResultChoices(question, pattern) {
    const match = pattern.exec(question.text.normalize("NFKC"));
    if (!match) return null;
    const raw = match[1].toUpperCase();
    const choices =
      question.kind === "judge"
        ? [normalizeChoice(raw)]
        : raw.match(/[A-H]/g) || [];
    if (
      !choices.length ||
      choices.some((choice) => !choice) ||
      new Set(choices).size !== choices.length ||
      (question.kind !== "multiple" && choices.length !== 1) ||
      question.kind === "unsupported"
    )
      return null;
    return choices.sort();
  }

  function readBlankResult(question, correct) {
    const label = correct
      ? "(?:正确|参考|标准)答案"
      : "(?:我的|您的|你的|学生)答案";
    const pattern = new RegExp(
      label +
        "\\s*[：:]\\s*([\\s\\S]*?)(?=(?:正确|参考|标准|我的|您的|你的|学生)答案\\s*[：:]|(?:答案解析|解析|得分)\\s*[：:]|$)",
    );
    const texts = question.node
      ? [...question.node.querySelectorAll("p,div,span,li,dd")]
          .filter(visible)
          .map(cleanText)
          .filter((text) =>
            new RegExp("^\\s*" + label + "\\s*[：:]").test(text),
          )
      : [];
    const content = [
      ...texts.sort((a, b) => a.length - b.length),
      question.text,
    ]
      .map((text) => pattern.exec(text)?.[1]?.trim())
      .find((text) => text);
    if (!content) return null;
    const markers = [
      ...content.matchAll(
        /(^|\n)\s*(?:第([一二三四五六七八九十\d]+)空\s*[：:]?|[（(](\d+)[）)]\s*[：:]?)\s*/g,
      ),
    ];
    if (!markers.length)
      return question.blankCount > 1 ? null : [normalizeBlank(content)];
    const number = (value) =>
      /^\d+$/.test(value)
        ? Number(value)
        : value === "十"
          ? 10
          : value.includes("十")
            ? (value[0] === "十"
                ? 1
                : "一二三四五六七八九".indexOf(value[0]) + 1) *
                10 +
              (value.endsWith("十")
                ? 0
                : "一二三四五六七八九".indexOf(value.at(-1)) + 1)
            : "一二三四五六七八九".indexOf(value) + 1;
    if (
      markers.some(
        (marker, index) => number(marker[2] || marker[3]) !== index + 1,
      )
    )
      return null;
    const values = markers.map((marker, index) =>
      normalizeBlank(
        content.slice(
          marker.index + marker[0].length,
          markers[index + 1]?.index,
        ),
      ),
    );
    return values.every((value) => value) &&
      (!question.blankCount || values.length === question.blankCount)
      ? values
      : null;
  }

  const resultChoiceValue =
    "(正确|错误|对|错|√|×|true|false|[A-H](?:[\\s、,，;；]*[A-H])*)(?![A-Z0-9_])";
  const correctChoicePattern = new RegExp(
    "(?:正确|参考|标准)答案\\s*[：:]?\\s*" + resultChoiceValue,
    "i",
  );
  const submittedChoicePattern = new RegExp(
    "(?:我的|您的|你的|学生)答案\\s*[：:]?\\s*" + resultChoiceValue,
    "i",
  );

  const feedbackLabel = /(?:正确|参考|标准|我的|您的|你的|学生)答案\s*[：:]/;
  const optionPrefix = /^\s*\(?([A-H])(?:\s*[.、:)]+\s*|\s+)/;
  const inlineOption = /(^|\s)([A-H])(?:[.、:)]+\s*|\s+)(?=\S)/g;
  const normalizePaperText = (value) =>
    value
      .normalize("NFKC")
      .replace(/[\s\u200b-\u200d\ufeff]+/g, "")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'");

  function headingMetadataOnly(text) {
    const tokens = text.replace(/[\[\]【】():、.,]/g, "");
    return /^(?:第?\d+(?:题)?|单选题|多选题|判断题|填空题|简答题|本题|得分|满分|分值|评分|分)*$/.test(
      tokens,
    );
  }

  function correctionStem(text) {
    // Legacy checkpoints can include a separate score line in the saved heading.
    let stem = normalizePaperText(
      text.replace(
        /(?:\r?\n|(?<=[。.!?？]))\s*(?:本题)?(?:得分|满分|分值|评分)\s*[:：]\s*\d+(?:\.\d+)?\s*分?\s*$/,
        "",
      ),
    );
    let previous;
    do {
      previous = stem;
      stem = stem
        .replace(
          /^(?:第\d+题[:、.]?|\d+[.、)](?=\D)|\d+(?=[\[【(](?:多选题|单选题|判断题|填空题)))/,
          "",
        )
        .replace(
          /^(?:[\[【(](?:多选题|单选题|判断题|填空题)(?:[,、:;]?(?:共|本题)?\d+(?:\.\d+)?分)?[\]】)]|(?:多选题|单选题|判断题|填空题)[:、])/,
          "",
        )
        .replace(
          /^[\[【(](?:本题)?\d+(?:\.\d+)?分[\]】)]|[\[【(](?:本题)?\d+(?:\.\d+)?分[\]】)](?=[。.!?]*$)/g,
          "",
        );
    } while (stem !== previous);
    return stem
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[。.!?]+$/, "");
  }

  function correctionOption(text, key) {
    const normalized = text.normalize("NFKC");
    const prefix = optionPrefix.exec(normalized);
    return normalizePaperText(
      prefix?.[1] === key ? normalized.slice(prefix[0].length) : normalized,
    )
      .replace(
        /(?:\((?:正确答案|我的答案|已选)\)|【(?:正确答案|我的答案|已选)】|[✓✔√])$/,
        "",
      )
      .replace(/[。.!?]+$/, "");
  }

  function readOnlyCorrectionOptions(node) {
    const candidates = [];
    for (const element of node.querySelectorAll(
      'li,label,p,div,span,[role="radio"],[role="checkbox"]',
    )) {
      if (!visible(element)) continue;
      const text = cleanText(element).normalize("NFKC");
      const structured = structuredOption(element);
      const key = optionPrefix.exec(text)?.[1] || structured?.key;
      if (
        !key ||
        feedbackLabel.test(text) ||
        [...text.matchAll(inlineOption)].length > 1
      )
        continue;
      const optionText = correctionOption(
        structured?.key === key ? structured.text : text,
        structured?.key === key ? null : key,
      );
      if (!optionText) continue;
      candidates.push({ key, element, text: optionText });
    }
    const choices = new Map();
    for (const row of candidates) {
      if (
        candidates.some(
          (other) =>
            row.key !== other.key && row.element.contains(other.element),
        )
      )
        continue;
      const rows = choices.get(row.key) || [];
      rows.push(row);
      choices.set(row.key, rows);
    }
    if (choices.size < 2) return [];
    const options = [];
    for (const [key, rows] of choices) {
      // A prefix span may contain the marker and only the brand; the sibling holds the rest.
      const complete = rows.filter(
        (row) =>
          !rows.some(
            (other) => row !== other && other.element.contains(row.element),
          ),
      );
      const texts = new Set(complete.map((row) => row.text));
      if (texts.size !== 1) return [];
      options.push({ key, text: complete[0].text });
    }
    return options;
  }

  function correctionQuestion(question) {
    const beforeFeedback = question.text
      .split(feedbackLabel)[0]
      .normalize("NFKC");
    const markers = [...beforeFeedback.matchAll(inlineOption)];
    let stem = question.stem || beforeFeedback.slice(0, markers[0]?.index);
    if (question.kind === "fill")
      return {
        stem: correctionStem(stem),
        kind: "fill",
        options: Array.from(
          { length: question.blankCount || 0 },
          (_, index) => ({
            key: String(index + 1),
            text: "填空" + (index + 1),
          }),
        ),
      };
    if (!question.stem && question.kind === "judge")
      stem = stem.split(/\n\s*(?:正确|错误|对|错|√|×)\s*(?:\n|$)/)[0];
    let options = question.options.map((option) => ({
      key: option.key,
      text: correctionOption(
        option.content ?? option.text,
        option.content == null ? option.key : null,
      ),
    }));
    if (question.kind === "judge")
      options = ["对", "错"].map((key) => ({ key, text: key }));
    if (!options.length && question.node)
      options = readOnlyCorrectionOptions(question.node);
    if (!options.length)
      options = markers.map((mark, index) => ({
        key: mark[2],
        text: correctionOption(
          beforeFeedback.slice(mark.index, markers[index + 1]?.index),
          mark[2],
        ),
      }));
    return {
      stem: correctionStem(stem),
      kind: question.kind,
      options,
      formatVersion: 3,
    };
  }

  function correctionIdentity(question) {
    return JSON.stringify([
      question.kind,
      question.stem,
      question.options.map((option) => option.text).sort(),
    ]);
  }

  function recoverLegacyOptions(text, source) {
    const raw = text.split(feedbackLabel)[0].normalize("NFKC");
    // A letter span next to a text span can serialize as A正文, without a separator.
    // Its saved per-key prefix must agree, and every original key must appear once.
    const markers = [...raw.matchAll(/(^|\n)[\t ]*([A-H])(?:[.、:)][\t ]*)?/g)];
    if (markers.length !== source.options.length) return null;
    const options = markers.map((marker, index) => ({
      key: marker[2],
      text: correctionOption(
        raw.slice(marker.index + marker[0].length, markers[index + 1]?.index),
        null,
      ),
    }));
    if (
      new Set(options.map((option) => option.key)).size !== options.length ||
      new Set(options.map((option) => option.text)).size !== options.length ||
      options.some((option) => {
        const saved = source.options.find(
          (original) => original.key === option.key,
        );
        const prefix = saved && correctionOption(saved.text, null);
        return !prefix || !option.text || !option.text.startsWith(prefix);
      })
    )
      return null;
    return {
      ...source,
      stem: correctionStem(raw.slice(0, markers[0].index)),
      options,
      formatVersion: 3,
    };
  }

  function officialCorrectionPaper(feedback) {
    if (!feedback?.length || feedback.some((item) => !item.choices?.length))
      return null;
    const identities = new Set();
    const paper = [];
    for (const item of feedback) {
      let source = item.paper || correctionQuestion({ ...item, options: [] });
      if (item.paper && source.kind !== "fill" && source.formatVersion !== 3) {
        // Rebuild an old prefix-only capture from the platform's saved full text.
        // The recovered complete identity REPLACES it; never accept both meanings.
        if (typeof item.text !== "string" || !item.text.trim())
          throw new Error(
            "已保存的平台题目原文不完整，请回成绩页重新读取正确答案",
          );
        const validRecovery = (recovered) =>
          recovered &&
          recovered.stem &&
          !headingMetadataOnly(recovered.stem) &&
          recovered.options.length === source.options.length &&
          new Set(recovered.options.map((option) => option.key)).size ===
            recovered.options.length &&
          new Set(recovered.options.map((option) => option.text)).size ===
            recovered.options.length &&
          recovered.options.every((option) => {
            const original = source.options.find(
              (saved) => saved.key === option.key,
            );
            const prefix = original && correctionOption(original.text, null);
            return prefix && option.text.startsWith(prefix);
          });
        let recovered = correctionQuestion({
          ...item,
          stem: "",
          options: [],
          node: null,
        });
        if (!validRecovery(recovered))
          recovered = recoverLegacyOptions(item.text, source);
        if (!validRecovery(recovered))
          throw new Error(
            "已保存的平台题目原文无法完整重建，请回成绩页重新读取正确答案",
          );
        source = recovered;
      }
      const question = {
        ...source,
        stem: correctionStem(source.stem),
        options: source.options.map((option) => ({
          ...option,
          text: correctionOption(option.text, null),
        })),
      };
      const identity = correctionIdentity(question);
      if (
        identities.has(identity) ||
        !question.stem ||
        question.options.length < (question.kind === "fill" ? 1 : 2) ||
        new Set(source.options.map((option) => option.key)).size !==
          source.options.length ||
        question.options.some((option) => !option.text) ||
        new Set(question.options.map((option) => option.text)).size !==
          question.options.length
      )
        throw new Error("成绩页的题干或选项无法唯一识别，请核对重做试卷");
      const correctTexts =
        question.kind === "fill"
          ? item.choices
          : item.choices.map(
              (key) =>
                question.options.find((option) => option.key === key)?.text,
            );
      if (correctTexts.some((text) => !text))
        throw new Error("成绩页的正确答案无法对应选项，请核对重做试卷");
      identities.add(identity);
      paper.push({ identity, correctTexts, options: question.options });
    }
    return paper;
  }

  function matchOfficialAnswers(paper, questions) {
    if (!paper?.length) return null;
    if (paper.length !== questions.length)
      throw new Error("重做试卷题数与成绩页不一致，请核对试卷");
    const graded = new Map();
    for (const item of paper) {
      // Re-normalize saved identities too, including checkpoints made by the previous version.
      const [kind, stem, texts] = JSON.parse(item.identity);
      const form = {
        kind,
        stem: correctionStem(stem),
        options: texts.map((text) => ({ text: correctionOption(text, null) })),
      };
      const identity = correctionIdentity(form);
      if (graded.has(identity))
        throw new Error("成绩页有无法区分的重复题目，请核对试卷");
      graded.set(
        identity,
        kind === "fill"
          ? item.correctTexts
          : item.correctTexts.map((text) => correctionOption(text, null)),
      );
    }
    const answers = questions.map((question) => {
      const form = correctionQuestion(question);
      const identity = correctionIdentity(form);
      const correctTexts = graded.get(identity);
      if (!correctTexts) {
        const sameStem = [...graded.keys()]
          .map((key) => JSON.parse(key))
          .filter(([kind, stem]) => kind === form.kind && stem === form.stem);
        let detail = "";
        if (sameStem.length === 1) {
          const current = form.options.map((option) => option.text);
          const expected = sameStem[0][2].find(
            (text) => !current.includes(text),
          );
          const observed = current.find(
            (text) => !sameStem[0][2].includes(text),
          );
          if (expected && observed)
            detail =
              "；选项正文差异：平台“" +
              expected.slice(0, 80) +
              "”，当前“" +
              observed.slice(0, 80) +
              "”";
        }
        const candidates = [...graded.entries()]
          .map(([key, correctTexts]) => {
            const [kind, stem, texts] = JSON.parse(key);
            return { kind, stem, options: texts, correctTexts };
          })
          .filter((saved) => saved.kind === form.kind);
        const sameOptions = candidates.filter(
          (saved) =>
            JSON.stringify([...saved.options].sort()) ===
            JSON.stringify(form.options.map((option) => option.text).sort()),
        );
        const error = new Error(
          "重做试卷第 " +
            question.id.slice(1) +
            " 题与成绩页题干或选项不一致，请核对" +
            detail,
        );
        error.quizMismatch = {
          questionId: question.id,
          current: {
            kind: form.kind,
            stem: form.stem,
            options: form.options.map((option) => ({
              key: option.key,
              text: option.text,
            })),
          },
          platform: (sameOptions.length ? sameOptions : candidates).slice(
            0,
            12,
          ),
        };
        throw error;
      }
      graded.delete(identity);
      if (question.kind === "fill")
        return { id: question.id, choices: correctTexts, certain: true };
      const choices = correctTexts.map(
        (text) => form.options.find((option) => option.text === text)?.key,
      );
      return { id: question.id, choices, certain: true };
    });
    if (graded.size) throw new Error("重做试卷题数与成绩页不一致，请核对试卷");
    validateAnswers(questions, answers);
    return answers;
  }

  // Read only the embedded font's actual cmap; ordinary Chinese is never a wildcard.
  function encodedFontCharacters(doc) {
    try {
      const faces = [...doc.querySelectorAll("style")]
        .flatMap((style) =>
          [...style.textContent.matchAll(/@font-face\s*\{[^}]+\}/gi)].map(
            (match) => match[0],
          ),
        )
        .filter((face) =>
          /font-family\s*:\s*['"]?font-cxsecret['"]?\s*;/i.test(face),
        );
      const sources = [
        ...new Set(
          faces.map((face) => /base64,([A-Za-z0-9+/=]+)/.exec(face)?.[1]),
        ),
      ];
      if (sources.length !== 1 || !sources[0] || sources[0].length > 2000000)
        return [];
      const bytes = Uint8Array.from(atob(sources[0]), (char) =>
        char.charCodeAt(0),
      );
      const view = new DataView(bytes.buffer),
        u16 = (offset) => view.getUint16(offset),
        u32 = (offset) => view.getUint32(offset);
      let cmap;
      for (let index = 0; index < u16(4); index++) {
        const offset = 12 + index * 16;
        if (u32(offset) === 0x636d6170) cmap = u32(offset + 8);
      }
      if (cmap == null) return [];
      const chars = new Set();
      let inspected = 0;
      for (let index = 0; index < u16(cmap + 2); index++) {
        const record = cmap + 4 + index * 8;
        if (![0, 3].includes(u16(record))) continue;
        const table = cmap + u32(record + 4);
        if (u16(table) !== 4) return []; // Unsupported fonts require the existing review flow.
        const segments = u16(table + 6) / 2;
        for (let segment = 0; segment < segments; segment++) {
          const end = u16(table + 14 + segment * 2);
          const start = u16(table + 16 + segments * 2 + segment * 2);
          const delta = u16(table + 16 + segments * 4 + segment * 2);
          const address = table + 16 + segments * 6 + segment * 2;
          const range = u16(address);
          for (let code = start; code <= end && code < 65535; code++) {
            if (++inspected > 100000) return [];
            const glyph = range
              ? u16(address + range + (code - start) * 2)
              : (code + delta) & 65535;
            const char = String.fromCodePoint(code);
            if (glyph && /\p{Script=Han}/u.test(char)) chars.add(char);
            if (chars.size > 10000) return [];
          }
        }
      }
      return [...chars];
    } catch {
      return [];
    }
  }

  function matchEncodedOfficialAnswers(
    paper,
    questions,
    encodedQuestions,
    fontCharacters,
  ) {
    if (
      !paper?.length ||
      paper.length !== questions.length ||
      !encodedQuestions?.length ||
      !fontCharacters?.length ||
      fontCharacters.length > 10000
    )
      return null;
    const encoded = new Set(encodedQuestions),
      alphabet = new Set(fontCharacters),
      mapping = new Map();
    const saved = paper.map((item) => {
      const [kind, stem, texts] = JSON.parse(item.identity);
      return {
        kind,
        stem: correctionStem(stem),
        options: texts.map((text) => correctionOption(text, null)),
      };
    });
    const current = questions.map((question) => ({
      ...correctionQuestion(question),
      id: question.id,
    }));
    const compatible = (raw, plain, learn = false) => {
      const left = [...raw],
        right = [...plain];
      if (left.length !== right.length) return false;
      const changes = new Map();
      for (let index = 0; index < left.length; index++) {
        const char = left[index],
          target = right[index];
        if (!alphabet.has(char)) {
          if (char !== target) return false;
          continue;
        }
        const known = mapping.get(char) ?? changes.get(char);
        if (
          (known != null && known !== target) ||
          !/\p{Script=Han}/u.test(target)
        )
          return false;
        changes.set(char, target);
      }
      if (learn)
        for (const [char, target] of changes) mapping.set(char, target);
      return true;
    };
    // Learn only from unique content matches, never question numbers or option letters.
    // Iterate because one stem can resolve characters needed by another stem or option.
    for (let pass = 0; pass <= questions.length * 2; pass++) {
      const before = mapping.size;
      for (const form of current) {
        if (!encoded.has(form.id)) continue;
        const candidates = saved.filter(
          (item) =>
            item.kind === form.kind &&
            item.options.length === form.options.length &&
            compatible(form.stem, item.stem),
        );
        if (candidates.length !== 1) continue;
        const candidate = candidates[0];
        compatible(form.stem, candidate.stem, true);
        if (form.kind === "judge") continue;
        const pendingOptions = new Set(form.options);
        const remainingTexts = new Set(candidate.options);
        let assigned;
        do {
          assigned = false;
          for (const option of pendingOptions) {
            const matches = [...remainingTexts].filter((text) =>
              compatible(option.text, text),
            );
            if (matches.length !== 1) continue;
            compatible(option.text, matches[0], true);
            pendingOptions.delete(option);
            remainingTexts.delete(matches[0]);
            assigned = true;
          }
        } while (assigned && pendingOptions.size);
      }
      if (mapping.size === before) break;
    }
    const decode = (text) =>
      [...text]
        .map((char) =>
          alphabet.has(char) ? (mapping.get(char) ?? "\uFFFD") : char,
        )
        .join("");
    const decoded = questions.map((question, index) => {
      if (!encoded.has(question.id)) return question;
      const form = current[index];
      return {
        ...question,
        stem: decode(form.stem),
        options: form.options.map((option) => ({
          ...option,
          content: form.kind === "judge" ? option.text : decode(option.text),
        })),
      };
    });
    // Full exact matching enforces unique questions AND options, remaps shuffled letters,
    // rejects unknown glyphs, altered answers, duplicates and partial decoding.
    try {
      return matchOfficialAnswers(paper, decoded);
    } catch {
      return null;
    }
  }

  function reviewedPlatformChoices(
    questions,
    paper,
    feedback,
    encodedQuestions,
  ) {
    if (
      questions.length !== paper.length ||
      questions.length !== feedback?.length ||
      !encodedQuestions?.length
    )
      return null;
    const encodedIds = new Set(encodedQuestions);
    const rows = [];
    const answers = [];
    for (const [index, question] of questions.entries()) {
      const saved = feedback[index];
      const [kind, stem, texts] = JSON.parse(paper[index].identity);
      const current = correctionQuestion(question);
      if (saved.id !== question.id || kind !== current.kind) return null;
      const choices = [...saved.choices];
      if (kind === "fill") {
        if (
          encodedIds.has(question.id) ||
          correctionIdentity(current) !== paper[index].identity
        )
          return null;
      } else {
        const optionKeys = current.options.map((option) => option.key);
        const savedOptions = paper[index].options;
        if (
          !savedOptions ||
          current.options.length !== texts.length ||
          optionKeys.length !== savedOptions.length ||
          new Set(optionKeys).size !== optionKeys.length ||
          savedOptions.some((option) => !optionKeys.includes(option.key))
        )
          return null;
        if (
          !encodedIds.has(question.id) &&
          (current.stem !== stem ||
            current.options.some(
              (option) =>
                option.text !==
                correctionOption(
                  savedOptions.find(
                    (savedOption) => savedOption.key === option.key,
                  ).text,
                  null,
                ),
            ))
        )
          return null;
        if (encodedIds.has(question.id))
          rows.push({ id: question.id, stem, options: savedOptions, choices });
      }
      answers.push({ id: question.id, choices, certain: true });
    }
    try {
      validateAnswers(questions, answers);
    } catch {
      return null;
    }
    return rows.length
      ? { rows, answers, approval: JSON.stringify({ rows, answers }) }
      : null;
  }

  function inspectQuizResult(expectedCount = 0) {
    const questions = describeQuestions();
    const feedback = questions.map((question) => {
      const choices =
        question.kind === "fill"
          ? readBlankResult(question, true)
          : readResultChoices(question, correctChoicePattern);
      return {
        id: question.id,
        text: question.text,
        kind: question.kind,
        paper: correctionQuestion({
          ...question,
          blankCount: question.blankCount || choices?.length || 0,
        }),
        choices,
        submitted:
          question.kind === "fill"
            ? readBlankResult(question, false)
            : readResultChoices(question, submittedChoicePattern),
      };
    });
    const resultAreas = [
      ...document.querySelectorAll(
        "[data-quiz-result],.mark_title,.mark_result,.result-title,.workStatus,.score,.ZyTop,.Zy_TItle,.result",
      ),
    ].filter(visible);
    const resultText = resultAreas.map(cleanText).join("\n").slice(0, 16000);
    const paired = feedback.filter(
      (item) => item.choices?.length && item.submitted?.length,
    );
    const editable = questions.some((question) =>
      question.kind === "fill"
        ? question.blanks.length
        : question.options.length &&
          question.node.querySelector(
            'input[type="radio"]:enabled,input[type="checkbox"]:enabled',
          ),
    );
    const platformCompleted = platformQuizCompleted(
      questions,
      editable,
      resultAreas,
    );
    const complete =
      platformCompleted ||
      /提交成功|已提交|测验已完成|已完成测验|本次得分|作业已完成/.test(
        resultText,
      ) ||
      (questions.length > 0 &&
        !editable &&
        (paired.length > 0 ||
          resultAreas.some((area) =>
            /^(?:任务点)?已完成$/.test(cleanText(area)),
          )));
    const score = /(?:本次)?得分\s*[:：]?\s*(\d+(?:\.\d+)?)/.exec(resultText);
    const total = /(?:满分|总分)\s*[:：]?\s*(\d+(?:\.\d+)?)/.exec(resultText);
    const gradedIncorrect =
      complete &&
      (Boolean(score && total && Number(total[1]) > Number(score[1])) ||
        paired.some((item) =>
          item.kind === "fill"
            ? JSON.stringify(item.choices.map(normalizeBlank)) !==
              JSON.stringify(item.submitted.map(normalizeBlank))
            : item.choices.join(",") !== item.submitted.join(","),
        ));
    const allCorrect =
      complete &&
      !gradedIncorrect &&
      (/(?:^|[\s：:，,。])(?:全部正确|全部答对)(?:$|[\s！!。])/.test(
        resultText,
      ) ||
        Boolean(
          score &&
            total &&
            Number(total[1]) > 0 &&
            Number(score[1]) === Number(total[1]),
        ) ||
        (paired.length > 0 &&
          paired.length === feedback.length &&
          (!expectedCount || paired.length === expectedCount) &&
          !quizPaging()));
    return {
      complete,
      platformCompleted,
      allCorrect,
      gradedIncorrect,
      feedback,
      resultText,
      paging: quizPaging(),
      pending:
        editable &&
        /待完成|未提交/.test((document.body?.innerText || "").slice(0, 200)),
      canRetry: Boolean(retryControl()),
    };
  }

  function watchSubmissionAlert() {
    const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    const original = page.alert;
    let failure = "",
      phase = "waiting",
      timer,
      active = true;
    const proto = page.XMLHttpRequest?.prototype;
    const open = proto?.open,
      sendRequest = proto?.send;
    const requests = new WeakMap();
    const formPaths = new Set(
      [...document.querySelectorAll("form[action]")].map((form) => {
        try {
          return new URL(form.action, location.href).pathname;
        } catch {
          return "";
        }
      }),
    );
    function observeOpen(method, url) {
      try {
        const path = new URL(String(url), location.href).pathname;
        const kind = /\/work\/validate\/?$/.test(path)
          ? "validation"
          : String(method).toUpperCase() === "POST" && formPaths.has(path)
            ? "submission"
            : "";
        if (active && kind) requests.set(this, kind);
      } catch {}
      return Reflect.apply(open, this, arguments);
    }
    function observeSend() {
      const kind = requests.get(this);
      if (active && kind) {
        phase = kind;
        send({ type: "SUBMISSION_PHASE", phase: kind });
        if (controllerPage) saveSubmissionPhase(kind);
        this.addEventListener(
          "loadend",
          () => {
            if (!active) return;
            try {
              if (!this.status || this.status >= 400) {
                failure =
                  kind === "validation"
                    ? "提交前平台校验未成功，未确认交卷，请检查网络或登录状态"
                    : "交卷请求未取得成功响应，结果未知；仅核对结果，不重复交卷";
                return;
              }
              const data =
                this.responseType === "json"
                  ? this.response
                  : JSON.parse(this.responseText);
              if (kind === "validation") {
                if (Number(data.status) === 1)
                  failure = "平台提示账号异常，请重新登录";
                else if ([2, 3].includes(Number(data.status))) {
                  if (phase === "validation") {
                    phase = "validated";
                    send({ type: "SUBMISSION_PHASE", phase });
                    if (controllerPage) saveSubmissionPhase(phase);
                  }
                } else
                  failure = "提交前平台校验未允许继续，请查看页面或重新登录";
              } else if (!data.status)
                failure = "平台未接受本次交卷，请查看平台提示；答案已保留";
              else {
                phase = "accepted";
                send({ type: "SUBMISSION_PHASE", phase });
                if (controllerPage) saveSubmissionPhase(phase);
              }
            } catch {
              failure = "平台返回了无法确认的提交响应；仅核对结果，不重复交卷";
            }
          },
          { once: true },
        );
      }
      return Reflect.apply(sendRequest, this, arguments);
    }
    function stop() {
      active = false;
      clearTimeout(timer);
      if (page.alert === observe) page.alert = original;
      if (proto?.open === observeOpen) proto.open = open;
      if (proto?.send === observeSend) proto.send = sendRequest;
    }
    function observe(message) {
      if (
        typeof message === "string" &&
        /提交失败|账号.*异常|重新登录|刷新页面后重试|验证码/.test(message)
      )
        failure = /验证码/.test(message)
          ? "平台要求验证码，请在答题页手动完成验证"
          : message.trim().slice(0, 160);
      return Reflect.apply(original, page, arguments);
    }
    page.alert = observe;
    try {
      if (proto) {
        proto.open = observeOpen;
        proto.send = observeSend;
      }
    } catch {}
    timer = setTimeout(stop, 180000);
    return {
      stop,
      get failure() {
        return failure;
      },
      get phase() {
        return phase;
      },
    };
  }

  function resolveSubmissionResume(
    saved,
    questions,
    fontCharacters,
    encodedIds,
    pending,
  ) {
    const signature = sheetSignature(questions);
    if (!saved.forceReview && signature === saved.snapshot.signature)
      return { signature, questions, answers: saved.answers };
    let answers = null;
    if (saved.paper?.length) {
      answers = matchEncodedOfficialAnswers(
        saved.paper,
        questions,
        encodedIds,
        fontCharacters,
      );
      if (!answers) {
        try {
          answers = matchOfficialAnswers(saved.paper, questions);
        } catch {}
      }
    }
    // Older checkpoints did not retain the platform's plain-text paper. Never infer
    // that question numbers or unchanged letters prove content identity.
    return { signature, questions, answers, needsReview: true, pending };
  }

  async function workerQuiz(action, payload) {
    if (!["release", "result", "selections"].includes(action))
      requireExecutor();
    if (action !== "release" && !localFeaturesAllowed())
      throw new Error("请先阅读并同意用户协议");
    if (
      [
        "snapshot",
        "resume-submission",
        "fill",
        "submit",
        "confirm",
        "retry",
        "confirm-retry",
      ].includes(action) &&
      !(action === "snapshot" && payload.textOnly) &&
      !isAllowedStudyPractice(document)
    )
      throw Object.assign(new Error("当前测验需要手动作答，请在课程页面处理"), {
        logCode: "practice_manual",
      });
    if (action === "practice-state") {
      checkWorkerRun(workerSheet, payload.runId);
      verifySheet(payload.signature);
      return {};
    }
    if (action === "snapshot") {
      if (quizVerificationRequired())
        throw new Error("平台要求人工验证码，已暂停；请手动完成验证后继续");
      const result = inspectQuizResult();
      if (result.complete) return { result };
      const questions = describeQuestions();
      if (!questions.length) return { questions: [], pages: [] };
      const signature = sheetSignature(questions);
      workerSheet?.submissionAlert?.stop();
      const sheet = {
        signature,
        url: location.href,
        runId: payload.runId,
        answers: null,
        submitted: false,
        submittedAt: 0,
      };
      workerSheet = sheet;
      const screenshots = { pages: [], pageQuestionIds: [] };
      checkWorkerRun(sheet, payload.runId, payload.textOnly === true);
      const current = verifySheet(signature);
      const encodedQuestions = current
        .filter((question) => hasEncodedFont(question.node))
        .map((question) => question.id);
      const encodedIds = new Set(encodedQuestions);
      const visualQuestions = current.filter(
        (question) =>
          encodedIds.has(question.id) ||
          [
            ...question.node.querySelectorAll(
              'img,canvas,svg,math,video,audio,iframe,object,embed,[role="img"]',
            ),
          ].some(
            (element) =>
              !element.closest(
                '[aria-hidden="true"],[role="presentation"],[role="none"],.edui-toolbar,.edui-editor-toolbarbox,.edui-editor-toolbarboxouter,.cke_top,[role="toolbar"]',
              ) &&
              !question.blanks.some(
                (control) =>
                  control.frame === element ||
                  control.element.contains(element),
              ) &&
              visible(element),
          ),
      );
      if (visualQuestions.length && !payload.textOnly)
        Object.assign(
          screenshots,
          await captureQuestions(visualQuestions.map((q) => q.id)),
        );
      checkWorkerRun(sheet, payload.runId, payload.textOnly === true);
      return {
        ...screenshots,
        questions: publicQuestions(current),
        selections: current.map(questionSelection),
        visualQuestion: visualQuestions[0]?.id,
        visualQuestions: visualQuestions.map((question) => question.id),
        encodedQuestions,
        encodedFontCharacters: encodedFontCharacters(document),
        signature,
        paging: quizPaging(),
      };
    }
    if (action === "resume-submission") {
      const result = inspectQuizResult();
      if (result.complete) return { complete: true };
      const current = describeQuestions();
      const resolved = resolveSubmissionResume(
        payload,
        publicQuestions(current),
        encodedFontCharacters(document),
        current
          .filter((question) => hasEncodedFont(question.node))
          .map((question) => question.id),
        result.pending,
      );
      if (resolved.needsReview) {
        const answers =
          resolved.answers ||
          current.map((question) => ({
            ...questionSelection(question),
            certain: true,
          }));
        let valid = true;
        try {
          validateAnswers(current, answers);
        } catch {
          valid = false;
        }
        return {
          ...resolved,
          answers,
          valid,
          selections: current.map(questionSelection),
        };
      }
      checkSubmittedChoices(resolved.signature, resolved.answers);
      workerSheet?.submissionAlert?.stop();
      workerSheet = {
        signature: resolved.signature,
        url: location.href,
        runId: payload.runId,
        answers: resolved.answers,
        submitted: true,
        submittedAt: Date.now(),
        submissionAlert: watchSubmissionAlert(),
      };
      return resolved;
    }
    if (action === "images") {
      checkWorkerRun(workerSheet, payload.runId);
      verifySheet(payload.signature);
      const images = await captureQuestions(payload.ids);
      checkWorkerRun(workerSheet, payload.runId);
      verifySheet(payload.signature);
      return images;
    }
    if (action === "selections")
      return {
        selections: verifySheet(payload.signature).map(questionSelection),
      };
    if (action === "fill")
      return fillQuiz(
        payload.signature,
        payload.answers,
        payload.runId,
        payload.timing,
        payload,
      );
    if (action === "submit") {
      checkWorkerRun(workerSheet, payload.runId);
      verifySheet(payload.signature);
      if (!workerSheet.answers) throw new Error("尚未核对填写结果，未提交");
      if (workerSheet.submitted) return { submitted: true };
      checkSubmittedChoices(payload.signature, workerSheet.answers);
      if (quizPaging()) throw new Error("存在分页，需人工检查全部题目，未提交");
      const hold = workerSubmitHold(payload);
      if (hold)
        throw Object.assign(new Error(logMessages[hold][1]), { logCode: hold });
      const submit = actionControl(/^(提交|提交答案|提交作业|提交测验|交卷)$/);
      if (!submit) throw new Error("找不到可用的提交按钮，已保留填写结果");
      workerSheet.submitted = true;
      workerSheet.submittedAt = Date.now();
      workerSheet.submissionAlert = watchSubmissionAlert();
      submit.click();
      return { submitted: true, failure: workerSheet.submissionAlert.failure };
    }
    if (action === "confirm") {
      if (quizVerificationRequired())
        return { failure: "平台要求人工验证码，已暂停；请手动完成验证后继续" };
      if (
        !workerSheet?.submitted ||
        workerSheet.runId !== payload.runId ||
        workerSheet.released ||
        Date.now() - workerSheet.submittedAt > 150000
      )
        return {};
      if (workerSheet.submissionAlert.failure)
        return { failure: workerSheet.submissionAlert.failure };
      const back = document.querySelector("#submitBack");
      const backCancel = back?.querySelector("#submitBackCancel");
      if (
        !workerSheet.resultDismissed &&
        back &&
        visible(back) &&
        /未达到及格线[，,]?请重做/.test(cleanText(back)) &&
        backCancel &&
        visible(backCancel) &&
        !unavailable(backCancel)
      ) {
        workerSheet.resultDismissed = true;
        backCancel.click(); // Platform's own cancel opens the graded result, not another attempt.
        return { confirmed: true };
      }
      if (workerSheet.confirmed) return {};
      const localDialog = submissionDialog();
      if (!localDialog && !payload.parentDialog) return {};
      const hold = workerSubmitHold(payload);
      if (hold) return { approvalRequired: hold };
      try {
        checkSubmittedChoices(
          workerSheet.signature,
          workerSheet.answers,
          localDialog ? localDialog.multiWarning : payload.multiWarning,
        );
      } catch (error) {
        return { blocked: error.message };
      }
      if (!localDialog) return { parentVerified: true };
      workerSheet.confirmed = true;
      localDialog.button.click();
      return { confirmed: true, failure: workerSheet.submissionAlert.failure };
    }
    if (action === "result") {
      if (quizVerificationRequired())
        return { failure: "平台要求人工验证码，已暂停；请手动完成验证后继续" };
      const alert =
        workerSheet?.runId === payload.runId
          ? workerSheet?.submissionAlert
          : null;
      if (alert?.failure) return { failure: alert.failure };
      const result = inspectQuizResult(payload.expectedCount);
      if (result.complete) alert?.stop();
      return {
        ...result,
        submissionPhase: alert?.phase,
        questionCount: result.feedback.length,
        editableSignature: result.complete
          ? null
          : sheetSignature(describeQuestions()),
      };
    }
    if (action === "release") {
      if (workerRetry?.runId === payload.runId) workerRetry = null;
      if (workerSheet?.runId === payload.runId) {
        workerSheet.released = true;
        workerSheet.submissionAlert?.stop();
      }
      return {};
    }
    if (action === "retry-dialog")
      return {
        open: Boolean(submissionDialog(true)),
        canRetry: Boolean(retryControl()),
      };
    if (action === "retry") {
      const result = inspectQuizResult();
      const control =
        result.gradedIncorrect && !result.paging && retryControl();
      if (
        !result.gradedIncorrect ||
        result.paging ||
        (!control && !submissionDialog(true) && !payload.parentDialog)
      )
        throw new Error("当前测验不允许重做，已停止");
      workerSheet?.submissionAlert?.stop();
      workerSheet = null;
      workerRetry = { runId: payload.runId, confirmed: false };
      if (!submissionDialog(true) && !payload.parentDialog) control.click();
      return {};
    }
    if (action === "confirm-retry") {
      if (workerRetry?.runId !== payload.runId) return {};
      if (!workerRetry.confirmed) {
        const dialog = submissionDialog(true);
        if (dialog) {
          workerRetry.confirmed = true;
          dialog.button.click();
          return { confirmed: true };
        }
        if (payload.parentDialog) return { parentVerified: true };
      }
      const ready = questionNodes().length > 0 && !inspectQuizResult().complete;
      return { ready };
    }
    throw new Error("不支持的测验操作");
  }

  function quizRPC(target, action, payload = {}, timeout = 20000) {
    if (action === "fill" && quizRun?.id === payload.runId)
      quizRun.fillTarget = target;
    if (target.source === window) return workerQuiz(action, payload);
    const requestId = prefix + "-rpc-" + ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        quizRPCs.delete(requestId);
        reject(new Error("测验页面响应超时，请重新识别"));
      }, timeout);
      quizRPCs.set(requestId, {
        source: target.source,
        origin: target.origin,
        resolve,
        reject,
        timer,
      });
      post(target.source, target.origin, {
        type: "QUIZ_RPC",
        requestId,
        action,
        payload,
      });
    });
  }

  function stopQuiz(message, preserveCheckpoint = false, logCode) {
    const targetKey =
      "quiz-checkpoint-v2-" + (quizRun?.context || quizContext());
    const savedApi = GM_getValue(targetKey, null);
    if (
      ["api", "submitted"].includes(savedApi?.stage) &&
      savedApi.answers.length
    ) {
      preserveCheckpoint = true;
      GM_setValue(targetKey, {
        ...savedApi,
        paused: true,
        expires: Date.now() + 1800000,
      });
    }
    if (quizRun) {
      quizRun.cancelled = true;
      quizRun.request?.abort?.();
      quizRun.submissionAlert?.stop();
      quizRun = null;
    }
    for (const rpc of quizRPCs.values()) {
      clearTimeout(rpc.timer);
      rpc.reject(new Error("自动测验已停止"));
    }
    quizRPCs.clear();
    if (!preserveCheckpoint) GM_setValue(targetKey, null);
    if (message) status(message, logCode);
    renderQuizMode();
  }

  function checkRun(run) {
    requireExecutor();
    if (!localFeaturesAllowed() || quizRun !== run || run.cancelled)
      throw new Error("自动测验已停止");
    if (quizContext() !== run.context)
      throw new Error("章节已变化，自动测验已停止");
  }

  async function discoverQuizTarget(run, resultOnly = false) {
    // Active probing handles late-loaded cross-origin quiz frames.
    for (let attempt = 0; attempt < 8; attempt++) {
      checkRun(run);
      refreshQuestionFrames({ id: run.id });
      await pause(650);
      checkRun(run);
      if (resultOnly) {
        const sources = [
          { source: window, origin: location.origin },
          ...quizFrames.values(),
        ].filter(
          (frame, index, all) =>
            all.findIndex((other) => other.source === frame.source) === index &&
            frameVisible(frame.source) !== false,
        );
        const editable = [];
        for (const source of sources) {
          try {
            const result = await quizRPC(source, "result", {}, 2000);
            checkRun(run);
            if (result.complete) return source;
            const saved = savedQuizCheckpoint();
            if (result.failure) {
              const error = new Error(result.failure);
              error.platformSubmissionFailure = true;
              throw error;
            }
            if (
              saved?.stage === "submitted" &&
              result.editableSignature === saved.snapshot?.signature
            )
              return source;
            if (
              result.editableSignature &&
              result.questionCount === saved?.snapshot?.questions?.length
            )
              editable.push(source);
          } catch (error) {
            checkRun(run);
            if (error.platformSubmissionFailure) throw error;
          }
        }
        if (editable.length === 1) return editable[0];
        if (editable.length > 1)
          throw new Error("存在多个可填写试卷，无法安全恢复，请核对页面");
        continue;
      }
      const targets = [...quizFrames.values()].filter(
        (frame) =>
          frame.questionCount > 0 &&
          Date.now() - frame.seen < 2500 &&
          frameVisible(frame.source) !== false,
      );
      if (
        questionNodes().length &&
        !targets.some((frame) => frame.source === window)
      )
        targets.push({ source: window, origin: location.origin });
      if (targets.length > 1)
        throw new Error("同时识别到多个测验区域，请手动确认，未提交");
      if (targets.length === 1) return targets[0];
    }
    throw new Error("题目尚未加载，已暂停；加载完成后点击“重试自动测验”");
  }

  function quizBatchSnapshot(snapshot, questions) {
    const ids = new Set(questions.map((question) => question.id));
    const visual = snapshot.forceVision
      ? [...ids]
      : (snapshot.visualQuestions || [snapshot.visualQuestion]).filter((id) =>
          ids.has(id),
        );
    const pages = visual.length
      ? (snapshot.pages || []).filter(
          (page, index) =>
            !snapshot.pageQuestionIds?.[index] ||
            snapshot.pageQuestionIds[index].some((id) => ids.has(id)),
        )
      : [];
    return {
      ...snapshot,
      questions,
      pages,
      visualQuestion: visual[0],
      visualQuestions: visual,
      encodedQuestions: (snapshot.encodedQuestions || []).filter((id) =>
        ids.has(id),
      ),
    };
  }

  function platformQuizCompleted(questions, editable, areas) {
    return (
      questions.length > 0 &&
      !editable &&
      areas.some((area) =>
        /(?:测试|测验|作业)[\s\S]{0,80}已完成|^已完成$/.test(cleanText(area)),
      )
    );
  }

  async function openManualQuizReview(session) {
    if (!requireAgreement(diagnosticRoot, () => openManualQuizReview(session)))
      return;
    if (!(await acquireExecutor())) {
      showLeaseUnavailable();
      return;
    }
    if (quizRun) stopQuiz("已暂停自动操作，正在读取当前题目", true);
    const run = {
      id: prefix + "-quiz-" + ++sequence,
      context: quizContext(),
      cancelled: false,
    };
    quizRun = run;
    quizPlaybackSuspension = run.context;
    setPlaybackEnabled(false, false);
    let target;
    try {
      target = await discoverQuizTarget(run);
      const snapshot = await quizRPC(
        target,
        "snapshot",
        { runId: run.id, textOnly: true },
        120000,
      );
      checkRun(run);
      if (snapshot.result?.platformCompleted || snapshot.result?.complete) {
        await continueAfterCompletedQuiz(run);
        return;
      }
      if (!snapshot.questions?.length || snapshot.paging)
        throw new Error("当前试卷未完整加载，无法打开整卷修改");
      const same =
        session?.signature === snapshot.signature && !session?.graded;
      const source = same ? session.answers : snapshot.selections;
      const answers = snapshot.questions.map((question) => {
        const saved = source?.find((answer) => answer.id === question.id);
        return {
          id: question.id,
          choices: [...(saved?.choices || [])],
          certain: true,
        };
      });
      const checkpoint = {
        stage: "review",
        context: run.context,
        expires: Date.now() + 1800000,
        attempt: 0,
        answers,
        snapshot: {
          questions: snapshot.questions,
          signature: snapshot.signature,
          selections: snapshot.selections,
        },
        manual: true,
      };
      GM_setValue(currentCheckpointKey(), checkpoint);
      showQuizAnswerPreview(run, snapshot, answers, false);
      run.preview.encodedQuestions = snapshot.encodedQuestions;
      run.preview.manual = true;
      run.preview.answerReview = snapshot.questions.map((question) => ({
        id: question.id,
        kind: question.kind,
        message: "第 " + question.id.slice(1) + " 题：核对当前题目并修改答案",
      }));
      showCapture(run.preview);
      stopQuiz("已打开整卷手动修改；核对后统一提交，不请求 API", true);
    } catch (error) {
      if (quizRun === run) stopQuiz("手动核对暂停：" + error.message, true);
    } finally {
      if (target)
        quizRPC(target, "release", { runId: run.id }, 2500).catch(() => {});
    }
  }

  const publicService = () =>
    assistantInfo || GM_getValue("kehang-service-info", null) || {};
  const apiBatchSize = () =>
    Math.max(1, Math.min(24, publicService().batchSize || 8));
  const apiFingerprint = () => "kehang-central-v1";
  const completeApiCheckpoint = (checkpoint) =>
    checkpoint?.stage === "api" &&
    checkpoint.answers?.length === checkpoint.snapshot?.questions?.length;

  function practiceReviewQuestion(question) {
    const compound = /^材料：([\s\S]+?)\n小题：([\s\S]+)$/.exec(
      question.stem || "",
    );
    const stem = (compound ? compound[2] : question.stem || "")
      .trim()
      .replace(
        /^(?:(?:第\s*\d+\s*题\s*|\d+\s*[.、)）]\s*)?)(?:[[【(（]\s*(?:单项选择题|单选题|多项选择题|多选题|判断题|是非题|填空题)\s*[\]】)）]|(?:单项选择题|单选题|多项选择题|多选题|判断题|是非题|填空题)\s*[:：])\s*/,
        "",
      );
    return {
      kind: question.kind,
      stem,
      context: compound ? compound[1] + " / 子题 " + question.id.slice(1) : "",
      options: question.options.map((option) => ({
        key: option.key,
        content: optionBody(option),
      })),
      blankCount: question.blankCount,
    };
  }

  function reviewPracticeAnswer(question, review, bank, online) {
    const result = lookupReviewSuggestions(bank, review, online);
    if (result.state !== "single" && result.state !== "consensus") return null;
    const candidate = result.candidates[0];
    const choices =
      question.kind === "fill" ? candidate.answer : candidate.keys;
    const answer = {
      id: question.id,
      choices,
      certain: true,
      source: candidate.sources.join("、"),
    };
    const invalid =
      question.kind === "fill"
        ? blankAnswerProblem(question, answer)
        : choiceAnswerProblem(question, answer);
    return invalid ? null : answer;
  }

  async function resolveStudyPracticeBatch(
    run,
    snapshot,
    sources,
    assertCurrent,
  ) {
    assertCurrent();
    const visual = new Set(
      snapshot.forceVision
        ? snapshot.questions.map((question) => question.id)
        : [
            ...(snapshot.visualQuestions || []),
            snapshot.visualQuestion,
            ...(snapshot.encodedQuestions || []),
          ],
    );
    const found = new Map();
    const questions = snapshot.questions;
    const sharedEnabled = sources.sharedBankEnabled && agreed();
    if (sources.bank || sources.onlineEnabled || sharedEnabled) {
      const pending = [];
      for (const question of questions) {
        if (visual.has(question.id)) continue;
        const review = practiceReviewQuestion(question);
        const answer = reviewPracticeAnswer(question, review, sources.bank);
        if (answer) found.set(answer.id, answer);
        else pending.push({ question, review, online: [] });
      }
      if (sharedEnabled && pending.length) {
        const { results, error } = await queryKehangReviewBatch(
          pending.map((entry) => entry.review),
          assertCurrent,
        );
        if (error) diagnostic("shared_bank_unavailable");
        for (const [index, entry] of pending.entries()) {
          entry.online = results[index];
          if (!entry.online.length) continue;
          const answer = reviewPracticeAnswer(
            entry.question,
            entry.review,
            sources.bank,
            entry.online,
          );
          if (answer) found.set(answer.id, answer);
        }
      }
      const onlinePending = sources.onlineEnabled
        ? pending.filter(
            (entry) => !entry.review.context && !found.has(entry.question.id),
          )
        : [];
      for (let index = 0; index < onlinePending.length; index += 2) {
        assertCurrent();
        const batch = onlinePending.slice(index, index + 2);
        const candidates = await Promise.all(
          batch.map(async (entry) => {
            let response;
            try {
              response = await queryIcodefReview(entry.review);
            } catch {
              return null;
            }
            return reviewPracticeAnswer(
              entry.question,
              entry.review,
              sources.bank,
              [...entry.online, response],
            );
          }),
        );
        assertCurrent();
        for (const answer of candidates)
          if (answer) found.set(answer.id, answer);
      }
    }
    assertCurrent();
    const missing = questions.filter((question) => !found.has(question.id));
    if (missing.length && canRequestAi()) {
      assertCurrent();
      if (run.apiTarget)
        await quizRPC(
          run.apiTarget,
          "practice-state",
          { signature: snapshot.signature, runId: run.id },
          5000,
        );
      assertCurrent();
      try {
        for (const answer of await requestQuizBatch(
          run,
          quizBatchSnapshot(snapshot, missing),
          assertCurrent,
        ))
          found.set(answer.id, answer);
      } catch (error) {
        assertCurrent();
        if (!found.size) throw error;
        for (const question of missing)
          found.set(question.id, {
            id: question.id,
            choices: [],
            certain: false,
            formatProblem: "AI 补题失败，请手动核对该题",
          });
      }
    }
    assertCurrent();
    return questions.map(
      (question) =>
        found.get(question.id) || {
          id: question.id,
          choices: [],
          certain: false,
          formatProblem: "题库未找到可用答案，请手动补全或在设置中启用 AI",
        },
    );
  }

  async function requestQuizAnswers(run, snapshot, saved = null) {
    if (completeApiCheckpoint(saved)) return saved.answers;
    const fingerprint = apiFingerprint();
    if (saved && saved.fingerprint !== fingerprint)
      throw new Error(
        "API 站点、接口或模型已变化，请点击“重新请求 API”重新获取整卷答案",
      );
    const size = apiBatchSize();
    const answers = saved?.answers
      ? normalizeApiAnswers(
          snapshot.questions.slice(0, saved.answers.length),
          saved.answers,
        )
      : [];
    const expectedIds = snapshot.questions
      .slice(0, answers.length)
      .map((question) => question.id);
    if (
      answers.some((answer, index) => answer.id !== expectedIds[index]) ||
      answers.length > snapshot.questions.length
    )
      throw new Error("保存的 API 分组答案与当前题号不一致，请重新获取答案");
    const sources = await readStudyReviewSources();
    checkRun(run);
    const groups = Math.ceil(snapshot.questions.length / size);
    for (
      let index = answers.length;
      index < snapshot.questions.length;
      index += size
    ) {
      checkRun(run);
      if (run.apiTarget) {
        await quizRPC(
          run.apiTarget,
          "practice-state",
          { signature: snapshot.signature, runId: run.id },
          5000,
        );
        checkRun(run);
      }
      const checkpoint = {
        context: run.context,
        expires: Date.now() + 1800000,
        stage: "api",
        paused: true,
        attempt: run.attempt || 0,
        fingerprint,
        batchSize: size,
        answers: [...answers],
        snapshot: {
          questions: snapshot.questions,
          signature: snapshot.signature,
          selections: snapshot.selections,
        },
      };
      GM_setValue(currentCheckpointKey(), checkpoint);
      if (run.preview) {
        run.preview.answers = [...answers];
        run.preview.apiPending = true;
        renderQuizAnswers(run.preview);
      }
      const group = Math.floor(index / size) + 1;
      status(
        "自动练习：正在查题库并补齐第 " +
          group +
          "/" +
          groups +
          " 组答案（已处理 " +
          answers.length +
          "/" +
          snapshot.questions.length +
          " 题）…",
        "quiz_progress",
      );
      const batch = quizBatchSnapshot(
        snapshot,
        snapshot.questions.slice(index, index + size),
      );
      const received = await resolveStudyPracticeBatch(
        run,
        batch,
        sources,
        () => checkRun(run),
      );
      checkRun(run);
      answers.push(...received);
      GM_setValue(currentCheckpointKey(), {
        ...checkpoint,
        answers: [...answers],
        expires: Date.now() + 1800000,
      });
      if (run.preview) {
        run.preview.answers = [...answers];
        renderQuizAnswers(run.preview);
      }
    }
    if (run.preview) run.preview.apiPending = false;
    return answers;
  }

  async function billingTaskHash(text) {
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(String(text)),
    );
    return [...new Uint8Array(bytes)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("");
  }
  function modelSupportsImages() {
    return !trialSelected() && publicService().images === true;
  }
  async function requestQuizBatch(
    run,
    snapshot,
    assertCurrent = () => checkRun(run),
  ) {
    if (!agreed())
      throw Object.assign(new Error("请先阅读并同意用户协议"), {
        logCode: "agreement_required",
      });
    if (trialSelected() && snapshot.visualQuestion)
      throw new Error("免费 AI 支持文字题。图片题可截图手动处理。");
    const credentials = (run.answerCredentials ??= await ensureAiBalance());
    assertCurrent();
    if (!assistantInfo) await refreshAssistant();
    if (!credentials.trialToken)
      return requestQuizAnswerGroup(run, snapshot, credentials, assertCurrent);
    const combined = [];
    for (const question of snapshot.questions) {
      const group =
        snapshot.questions.length === 1
          ? snapshot
          : quizBatchSnapshot(snapshot, [question]);
      combined.push(
        ...(await requestQuizAnswerGroup(
          run,
          group,
          credentials,
          assertCurrent,
        )),
      );
    }
    return combined;
  }

  async function requestQuizAnswerGroup(
    run,
    snapshot,
    credentials,
    assertCurrent,
  ) {
    const assertBalance = () => {
      assertCurrent();
      if (!agreed())
        throw Object.assign(new Error("请先阅读并同意用户协议"), {
          logCode: "agreement_required",
        });
      const selected = savedBalance();
      const storedPaidKey = GM_getValue(licenseStorageKey, null)?.key;
      const explicitPaid =
        storedPaidKey &&
        GM_getValue("kehang-trial-selected-v1", null) === false;
      const matches = credentials.trialToken
        ? !explicitPaid && selected?.trialToken === credentials.trialToken
        : selected?.key === credentials.key &&
          storedPaidKey === credentials.key;
      if (!matches) throw new Error("答题额度来源已更改，请重新发起查询。");
    };
    assertBalance();
    if (credentials.trialToken) {
      if (snapshot.visualQuestion)
        throw new Error("免费 AI 支持文字题。图片题可截图手动处理。");
      await pause(Math.max(0, 5100 - (Date.now() - trialLastCallAt)));
      assertBalance();
      trialLastCallAt = Date.now();
    }
    const encoded = new Set(snapshot.encodedQuestions || []);
    const questions = snapshot.questions.map((q) => ({
      id: q.id,
      kind: q.kind,
      text: encoded.has(q.id)
        ? "读取截图中题目 " + q.id.slice(1) + " 的题干和选项"
        : q.stem || q.text,
      options: q.options.map((o) => ({
        key: o.key,
        text: encoded.has(q.id) ? "" : o.content || o.text || "",
      })),
      ...(q.kind === "fill" ? { blankCount: q.blankCount } : {}),
    }));
    diagnostic("ai_request");
    const task = await billingTaskHash(
      run.billingTask ||
        (run.context || quizContext()) + ":attempt:" + (run.attempt || 0),
    );
    const data = await assistantRequest(
      "answers",
      {
        agreementVersion: AGREEMENT_VERSION,
        task,
        questions,
        images: snapshot.visualQuestion ? snapshot.pages || [] : [],
      },
      run,
      credentials,
      assertBalance,
    );
    assertCurrent();
    applyAnswerQuota(data, credentials);
    diagnostic(data.charged ? "ai_answers_charged" : "ai_answers_reused");
    return normalizeApiAnswers(snapshot.questions, data.answers);
  }

  function saveSubmissionPhase(phase) {
    const saved = savedQuizCheckpoint();
    if (saved?.stage !== "submitted") return;
    GM_setValue(currentCheckpointKey(), {
      ...saved,
      submissionPhase: phase,
      expires: Date.now() + 1800000,
    });
  }

  function checkSubmissionFailure(run, response) {
    const failure = run.submissionAlert?.failure || response?.failure;
    if (!failure) return;
    run.submissionFailure = failure;
    throw new Error("超星提示“" + failure + "” 请查看答题页核对勾选和平台提示");
  }

  async function resultAfterSubmit(run, target, expectedCount) {
    let sawResult = false;
    for (let attempt = 0; attempt < 90; attempt++) {
      checkRun(run);
      await pause(1000);
      checkRun(run);
      try {
        checkSubmissionFailure(run);
        if (run.awaitingConfirmation || run.submissionStarted) {
          const parentDialog =
            run.awaitingConfirmation && target.source !== window
              ? submissionDialog()
              : null;
          const { confirmed, total } = run.submitCoverage;
          const outcome = await quizRPC(
            target,
            "confirm",
            {
              runId: run.id,
              parentDialog: Boolean(parentDialog),
              multiWarning: parentDialog?.multiWarning,
              submitCoverage: run.submitCoverage,
              manualSubmit: run.manualSubmit,
            },
            2500,
          );
          checkRun(run);
          checkSubmissionFailure(run, outcome);
          if (outcome.approvalRequired) {
            run.confirmationProblem = true;
            throw Object.assign(
              new Error(
                quizRateText(confirmed, total) + "。请在答题页核对提交确认弹窗",
              ),
              { logCode: outcome.approvalRequired },
            );
          }
          if (outcome.blocked) {
            run.confirmationProblem = outcome.blocked;
            throw new Error(outcome.blocked);
          }
          if (outcome.parentVerified && parentDialog) {
            const current = submissionDialog();
            if (current?.button === parentDialog.button) {
              const hold = run.manualSubmit
                ? null
                : quizSubmitHold(confirmed, total);
              if (hold) {
                run.confirmationProblem = true;
                throw Object.assign(
                  new Error(
                    quizRateText(confirmed, total) +
                      "。请在答题页核对提交确认弹窗",
                  ),
                  { logCode: hold },
                );
              }
              run.awaitingConfirmation = false;
              requireExecutor();
              saveSubmissionPhase("confirmation-sent");
              current.button.click();
            }
            checkSubmissionFailure(run);
          }
          if (outcome.confirmed) run.awaitingConfirmation = false;
        }
        checkRun(run);
        const result = await quizRPC(
          target,
          "result",
          { runId: run.id, expectedCount },
          2500,
        );
        checkSubmissionFailure(run, result);
        const phases = {
          validation: "平台正在校验提交条件",
          validated: "平台校验已通过，等待确认或交卷",
          submission: "已发出交卷请求，等待平台返回",
          accepted: "平台已接收交卷，正在读取成绩",
        };
        if (result.submissionPhase) saveSubmissionPhase(result.submissionPhase);
        if (phases[result.submissionPhase])
          status("自动测验：" + phases[result.submissionPhase] + "…");
        if (result.complete) {
          if (result.platformCompleted || result.allCorrect) return result;
          if (
            wrongAnswerAction === "next" &&
            result.gradedIncorrect &&
            !result.paging
          )
            return result;
          // A wrong result can appear before the remainder of a graded paper is mounted.
          if (
            result.gradedIncorrect &&
            (!expectedCount ||
              result.feedback.length === expectedCount ||
              (!result.feedback.length && attempt >= 4))
          )
            return result;
          sawResult = true;
        }
      } catch (error) {
        checkRun(run);
        checkSubmissionFailure(run);
        if (
          run.submissionFailure ||
          run.confirmationProblem ||
          error.logCode === "practice_manual" ||
          attempt === 89
        )
          throw error;
      }
    }
    if (sawResult)
      throw new Error("已进入测验结果页，未能核对全部答案，请查看成绩");
    throw new Error(
      "平台尚未返回可确认的提交结果；已保留答案，可继续核对结果，不重复交卷",
    );
  }

  function showQuizAnswerPreview(
    run,
    snapshot,
    answers = null,
    platformAnswers = false,
  ) {
    run.preview = {
      id: run.id,
      pending: new Set(),
      discovering: false,
      refreshTimers: [],
      pages: snapshot.pages || [],
      count: snapshot.questions.length,
      errors: [],
      automatic: true,
      questions: snapshot.questions,
      selections: snapshot.selections,
      signature: snapshot.signature,
      answers,
      platformAnswers,
      answerSource: platformAnswers ? "平台原文" : "API 模型",
    };
    showCapture(run.preview);
  }

  function showGradedAnswers(run, result) {
    if (!result.feedback?.some((item) => item.submitted?.length)) return;
    const graded = {
      questions: result.feedback,
      answers: result.feedback.map((item) => ({
        id: item.id,
        choices: item.choices,
        certain: true,
      })),
      selections: result.feedback.map((item) => ({
        id: item.id,
        choices: item.submitted,
      })),
      platformAnswers: true,
      graded: true,
    };
    if (!run.preview) {
      showQuizAnswerPreview(run, graded, graded.answers, true);
    }
    Object.assign(run.preview, graded);
    renderQuizAnswers(run.preview);
  }

  async function continueAfterCompletedQuiz(run, { incorrect = false } = {}) {
    const outcome = incorrect
      ? "测验已提交，按设置跳过错题重做"
      : "平台确认测验已完成";
    quizOutcomeOnPage = outcome;
    clearQuizCheckpoint();
    quizFailureContext = run.context;
    closeAutomaticCapture();
    if (run.target?.source) completedQuizSources.add(run.target.source);
    quizRun = null;
    renderQuizMode();
    setPlaybackEnabled(true);
    status(outcome + "，继续检查同页其他任务后翻页");
    choose();
  }

  async function continueAfterIncorrectQuiz(run, result) {
    if (
      wrongAnswerAction !== "next" ||
      !result.complete ||
      !result.gradedIncorrect ||
      result.paging
    )
      return false;
    showGradedAnswers(run, result);
    await continueAfterCompletedQuiz(run, { incorrect: true });
    return true;
  }

  async function openQuizRetry(run, target, previous, attempt) {
    const { result } = previous;
    if (attempt >= 1)
      throw new Error("重做后成绩仍未全部正确，请查看平台批改结果");
    if (!result.gradedIncorrect || result.paging)
      throw new Error("尚未核对完整成绩，请查看成绩页");
    if (
      !result.feedback.length ||
      result.feedback.some((item) => !item.choices?.length)
    )
      throw new Error("成绩页缺少平台正确答案，请核对后手动重做");
    previous.paper = officialCorrectionPaper(result.feedback);
    const parentDialog = () =>
      target.source !== window ? submissionDialog(true) : null;
    if (!result.canRetry && !parentDialog()) {
      status("成绩已核对，正在等待可点击的重做入口", "quiz_retry_wait");
      let ready = false;
      for (let poll = 0; poll < 5 && !ready; poll++) {
        const availability = await quizRPC(target, "retry-dialog", {}, 1800);
        checkRun(run);
        ready = parentDialog() || availability.open || availability.canRetry;
        if (!ready && poll < 4) await pause(500);
      }
      if (!ready) throw new Error("未找到可点击的“重做”，请查看剩余重做次数");
    }
    checkRun(run);
    GM_setValue(currentCheckpointKey(), {
      context: run.context,
      expires: Date.now() + 1800000,
      stage: "retry",
      attempt: attempt + 1,
      previous,
    });
    status("自动测验：发现答案不一致，正在打开重做试卷…");
    await quizRPC(target, "retry", {
      runId: run.id,
      parentDialog: Boolean(parentDialog()),
    });
    checkRun(run);
    run.retryTarget = target;
    let confirmed = false;
    for (let poll = 0; poll < 12; poll++) {
      checkRun(run);
      const dialog = !confirmed && parentDialog();
      let progress;
      try {
        progress = await quizRPC(
          target,
          "confirm-retry",
          { runId: run.id, parentDialog: Boolean(dialog) },
          1500,
        );
      } catch {
        checkRun(run);
        break;
      }
      checkRun(run);
      if (progress.confirmed) confirmed = true;
      if (
        progress.parentVerified &&
        dialog &&
        parentDialog()?.button === dialog.button
      ) {
        confirmed = true;
        dialog.button.click();
      }
      if (
        progress.ready ||
        (!questionNodes().length && target.source === window)
      )
        break;
      await pause(350);
    }
    checkRun(run);
    return discoverQuizTarget(run);
  }

  async function runAutomaticQuiz(
    resume = null,
    platformReview = null,
    manualSubmit = false,
  ) {
    if (!agreed()) {
      status("请先点击开启连播，阅读并同意用户协议");
      return;
    }
    if (
      !localFeaturesAllowed() ||
      quizRun ||
      (!autoQuiz && !resume?.manual && !savedQuizCheckpoint()?.manual)
    )
      return;
    if (!(await acquireExecutor())) {
      showLeaseUnavailable();
      return;
    }
    if (quizRun || moving || pageAdvanceAttempted) return;
    if (!manualSubmit && chapterQuizTaskCompleted()) {
      acknowledgeCompletedChapterQuiz();
      if (!enabled && GM_getValue("enabled-" + COURSE_ID, false))
        setPlaybackEnabled(true, false);
      return;
    }
    resume ||= savedQuizCheckpoint();
    if (platformReview && resume?.stage !== "retry") {
      status("平台答案记录已过期，请返回成绩页重新读取");
      return;
    }
    const run = {
      id: prefix + "-quiz-" + ++sequence,
      context: quizContext(),
      cancelled: false,
      request: null,
      manualSubmit,
    };
    quizRun = run;
    quizPlaybackSuspension = run.context;
    setPlaybackEnabled(false, false);
    renderQuizMode();
    let target;
    let previous = null;
    let reviewed = resume?.stage === "review" ? resume : null;
    if (reviewed?.submissionReview && !reviewed.reviewApproved) {
      resume = { ...reviewed, stage: "submitted" };
      reviewed = null;
    }
    if (reviewed) {
      run.attempt = reviewed.attempt || 0;
      resume = null;
    }
    const apiResume = resume?.stage === "api" ? resume : null;
    if (apiResume) {
      run.attempt = apiResume.attempt || 0;
      resume = null;
    }
    try {
      target = await discoverQuizTarget(run, resume?.stage === "submitted");
      run.target = target;
      checkRun(run);
      if (!manualSubmit && chapterQuizTaskCompleted()) {
        await continueAfterCompletedQuiz(run);
        return;
      }
      previous = resume?.stage === "retry" ? resume.previous : null;
      if (resume?.stage === "retry") {
        run.attempt = resume.attempt;
        resume = null;
      }
      for (
        let attempt = resume ? resume.attempt : run.attempt || 0;
        attempt <= 1;
        attempt++
      ) {
        checkRun(run);
        let snapshot;
        let answers;
        let result;
        if (resume) {
          answers = resume.answers;
          snapshot = resume.snapshot;
          showQuizAnswerPreview(run, snapshot, answers, resume.platformAnswers);
          status("自动测验：正在检查提交结果，不重复交卷…");
          const rebound = await quizRPC(
            target,
            "resume-submission",
            {
              runId: run.id,
              snapshot,
              answers,
              paper: resume.paper,
              forceReview: Boolean(
                resume.submissionReview && !resume.reviewApproved,
              ),
            },
            20000,
          );
          if (rebound.needsReview) {
            const refreshed = {
              questions: rebound.questions,
              signature: rebound.signature,
              selections: rebound.selections,
            };
            const checkpoint = {
              ...resume,
              snapshot: refreshed,
              answers: rebound.answers,
              stage: rebound.pending ? "review" : "submitted",
              submissionReview: true,
              reviewApproved: false,
              canResubmit: Boolean(rebound.pending && rebound.valid),
              paused: true,
              expires: Date.now() + 1800000,
            };
            GM_setValue(currentCheckpointKey(), checkpoint);
            showQuizAnswerPreview(
              run,
              refreshed,
              rebound.answers,
              Boolean(resume.paper),
            );
            run.preview.submissionReview = checkpoint;
            showCapture(run.preview);
            throw new Error(
              rebound.pending
                ? "刷新后字体编码已变化，平台显示试卷待完成；请核对已有勾选后继续，无需重新请求 API"
                : "刷新后题目编码已变化，提交状态未知；保留答案，等待平台确认结果",
            );
          }
          run.awaitingConfirmation = true;
          run.submissionStarted = true;
          run.submitCoverage = resume.submitCoverage || {
            confirmed: snapshot.questions.length,
            total: snapshot.questions.length,
          };
          result = await resultAfterSubmit(
            run,
            target,
            snapshot.questions.length,
          );
          resume = null;
        } else {
          status("自动测验：正在截取全部题目…");
          snapshot = await quizRPC(
            target,
            "snapshot",
            { runId: run.id },
            120000,
          );
          checkRun(run);
          if (
            platformReview &&
            (platformReview.context !== run.context ||
              snapshot.signature !== platformReview.signature)
          )
            throw new Error("题目或选项已变化，请重新核对");
          // A redo may replace just the paper frame and leave its old result visible for a moment.
          for (let wait = 0; previous && snapshot.result && wait < 8; wait++) {
            await pause(600);
            checkRun(run);
            target = await discoverQuizTarget(run);
            snapshot = await quizRPC(
              target,
              "snapshot",
              { runId: run.id },
              120000,
            );
            checkRun(run);
          }
          if (snapshot.result) {
            if (
              snapshot.result.platformCompleted ||
              snapshot.result.allCorrect
            ) {
              await continueAfterCompletedQuiz(run);
              return;
            }
            if (await continueAfterIncorrectQuiz(run, snapshot.result)) return;
            if (previous)
              throw new Error("平台尚未打开可填写的重做试卷，请核对页面");
            showGradedAnswers(run, snapshot.result);
            if (
              !snapshot.result.gradedIncorrect ||
              !snapshot.result.feedback.length ||
              snapshot.result.feedback.some((item) => !item.choices?.length)
            )
              throw new Error("成绩页尚未显示可核对的完整正确答案，请查看成绩");
            previous = { result: snapshot.result };
            target = await openQuizRetry(run, target, previous, attempt);
            continue;
          }
          if (!snapshot.questions.length || snapshot.paging)
            throw new Error("题目未完整加载或存在分页，已停止，未提交");
          if (
            reviewed &&
            !previous &&
            reviewed.snapshot.signature !== snapshot.signature
          )
            throw new Error(
              "题目或选项已变化，已保存的答案不能复用，请重新获取答案",
            );
          if (
            apiResume &&
            !previous &&
            apiResume.snapshot.signature !== snapshot.signature
          )
            throw new Error(
              "题目或选项已变化，已保存的 API 分组不能复用，请重新获取答案",
            );
          if (
            snapshot.questions.some((question) =>
              question.kind === "fill"
                ? !question.blankCount
                : !["single", "multiple", "judge"].includes(question.kind) ||
                  question.options.length < 2 ||
                  question.options.some((option) => !option.key) ||
                  new Set(question.options.map((option) => option.key)).size !==
                    question.options.length,
            )
          )
            throw new Error(
              "含有暂不支持的题型或无法识别的选项，已停止，未请求 API",
            );
          const missingOptions = snapshot.questions.find(
            (question) =>
              ["single", "multiple"].includes(question.kind) &&
              !snapshot.visualQuestions?.includes(question.id) &&
              snapshot.visualQuestion !== question.id &&
              question.options.some((option) => !optionBody(option)),
          );
          if (missingOptions)
            throw new Error(
              "第 " +
                missingOptions.id.slice(1) +
                " 题未读取到完整选项正文，已停止，未请求 API；可先使用截图复制",
            );
          // Keep the existing click-to-copy preview available without touching the system clipboard.
          const paper = previous?.result?.feedback?.length
            ? officialCorrectionPaper(previous.result.feedback)
            : previous?.paper || reviewed?.paper;
          showQuizAnswerPreview(run, snapshot, null, Boolean(paper));
          let official = reviewed?.platformAnswers ? reviewed.answers : null;
          if (platformReview) {
            const review = reviewedPlatformChoices(
              snapshot.questions,
              paper,
              previous?.result?.feedback,
              snapshot.encodedQuestions,
            );
            if (!review || review.approval !== platformReview.approval)
              throw new Error("平台答案或字体识别结果已变化，请重新核对");
            official = review.answers;
          } else {
            try {
              official =
                matchEncodedOfficialAnswers(
                  paper,
                  snapshot.questions,
                  snapshot.encodedQuestions,
                  snapshot.encodedFontCharacters,
                ) || matchOfficialAnswers(paper, snapshot.questions);
            } catch (error) {
              if (error.quizMismatch && modelSupportsImages()) {
                if (!snapshot.pages?.length)
                  Object.assign(
                    snapshot,
                    await quizRPC(
                      target,
                      "images",
                      {
                        signature: snapshot.signature,
                        runId: run.id,
                        ids: snapshot.questions.map((q) => q.id),
                      },
                      120000,
                    ),
                  );
                checkRun(run);
                snapshot.forceVision = true;
                previous = null;
                official = null;
                status(
                  "当前文字无法可靠对应，改用当前题目截图按设置分组获取答案…",
                );
              } else {
                if (error.quizMismatch && previous) {
                  const review = reviewedPlatformChoices(
                    snapshot.questions,
                    paper,
                    previous.result.feedback,
                    snapshot.encodedQuestions,
                  );
                  if (review) {
                    error.platformReview = {
                      rows: review.rows,
                      approval: review.approval,
                      signature: snapshot.signature,
                      context: run.context,
                    };
                    error.message =
                      "重做页使用特殊字体，文字无法直接匹配。请在侧栏核对题目和选项";
                  }
                }
                throw error;
              }
            }
          }
          if (previous && !official)
            throw new Error("无法将平台答案与重做试卷对应，请手动核对");
          status(
            official
              ? "自动测验：按页面公布的正确答案修正…"
              : reviewed
                ? "自动测验：正在核对已保存的答案…"
                : completeApiCheckpoint(apiResume)
                  ? "自动测验：正在核对已保存的答案…"
                  : "自动练习：优先查题库，缺题时使用 AI…",
          );
          run.apiTarget = target;
          answers =
            official ||
            reviewed?.answers ||
            (await requestQuizAnswers(run, snapshot, apiResume));
          checkRun(run);
          run.preview.answers = answers;
          run.preview.platformAnswers = Boolean(official);
          run.preview.manual = Boolean(reviewed?.manual);
          const fromBank = answers.filter((answer) => answer.source).length;
          run.preview.answerSource = official
            ? "平台原文"
            : reviewed?.manual
              ? "手动核对"
              : fromBank
                ? "题库匹配 " +
                  fromBank +
                  " 题" +
                  (fromBank < answers.length ? " · 其余题见核对结果" : "")
                : "AI 或待核对";
          renderQuizAnswers(run.preview);
          const { confirmed, problems, total } = assessQuizAnswers(
            snapshot.questions,
            answers,
          );
          const rate = quizRateText(confirmed.length, total);
          run.submitCoverage = { confirmed: confirmed.length, total };
          run.manualSubmit = run.manualSubmit && !problems.length;
          let hold = run.manualSubmit
            ? null
            : quizSubmitHold(confirmed.length, total);
          run.preview.answerRate = rate;
          run.preview.answerReview = problems;
          run.preview.encodedQuestions = snapshot.encodedQuestions;
          const draftCheckpoint = {
            context: run.context,
            expires: Date.now() + 1800000,
            stage: "review",
            paused: true,
            attempt,
            answers,
            paper: official ? paper : null,
            platformAnswers: Boolean(official),
            manual: Boolean(reviewed?.manual),
            snapshot: {
              questions: snapshot.questions,
              signature: snapshot.signature,
              selections: snapshot.selections,
            },
          };
          GM_setValue(currentCheckpointKey(), draftCheckpoint);
          let fillAnswers = confirmed;
          if (!hold && problems.length) {
            const { selections } = await quizRPC(
              target,
              "selections",
              { signature: snapshot.signature },
              3000,
            );
            checkRun(run);
            const known = new Map(
              confirmed.map((answer) => [answer.id, answer]),
            );
            const entered = new Map(
              selections.map((selection) => [selection.id, selection]),
            );
            const candidate = snapshot.questions.map(
              (question) =>
                known.get(question.id) || {
                  ...entered.get(question.id),
                  certain: true,
                },
            );
            if (
              assessQuizAnswers(snapshot.questions, candidate).problems.length
            )
              hold = "quiz_review_required";
            else fillAnswers = candidate;
          }
          status(
            "自动测验：" + rate + "，正在填写并核对页面…",
            "quiz_progress",
          );
          const timing = quizTiming();
          const clickBudget = snapshot.questions.reduce(
            (time, q) =>
              time +
              timing.question +
              (q.blankCount || q.options.length) * timing.option,
            0,
          );
          const fill = fillAnswers.length
            ? await quizRPC(
                target,
                "fill",
                {
                  signature: snapshot.signature,
                  answers: fillAnswers,
                  runId: run.id,
                  timing,
                  draft: Boolean(hold),
                  preserve: hold ? [] : problems.map((problem) => problem.id),
                },
                20000 + clickBudget + timing.submit,
              )
            : await quizRPC(
                target,
                "selections",
                { signature: snapshot.signature },
                3000,
              );
          checkRun(run);
          run.preview.selections = fill.selections;
          const coverage = pageAnswerCoverage(
            snapshot.questions,
            fill.selections,
          );
          run.preview.pageAnswerRate =
            "页面完整作答 " + coverage.count + "/" + coverage.total + " 题";
          renderQuizAnswers(run.preview);
          if (hold || coverage.count < coverage.total) {
            hold ||= "quiz_review_required";
            GM_setValue(currentCheckpointKey(), {
              ...draftCheckpoint,
              snapshot: {
                ...draftCheckpoint.snapshot,
                selections: fill.selections,
              },
            });
            throw Object.assign(new Error(rate + "。" + logMessages[hold][1]), {
              logCode: hold,
            });
          }
          // Persist only this paper's identifiers/answers for a page reload during submission.
          const checkpoint = {
            context: run.context,
            expires: Date.now() + 1800000,
            stage: "submitted",
            submissionPhase: "prepared",
            attempt,
            answers: fillAnswers,
            paper: official ? paper : null,
            platformAnswers: Boolean(official),
            submitCoverage: run.submitCoverage,
            manual: Boolean(reviewed?.manual),
            snapshot: {
              questions: snapshot.questions,
              signature: snapshot.signature,
              selections: fill.selections,
            },
          };
          GM_setValue(currentCheckpointKey(), checkpoint);
          status("自动测验：正在提交并检查结果…");
          if (target.source !== window)
            run.submissionAlert = watchSubmissionAlert();
          saveSubmissionPhase("validation-pending");
          const submit = await quizRPC(
            target,
            "submit",
            {
              signature: snapshot.signature,
              runId: run.id,
              submitCoverage: run.submitCoverage,
              manualSubmit: run.manualSubmit,
            },
            90000,
          );
          checkSubmissionFailure(run, submit);
          run.awaitingConfirmation = true;
          run.submissionStarted = true;
          checkRun(run);
          result = await resultAfterSubmit(
            run,
            target,
            snapshot.questions.length,
          );
          run.submissionAlert?.stop();
          run.submissionAlert = null;
        }
        checkRun(run);
        run.manualSubmit = false;
        if (result.platformCompleted || result.allCorrect) {
          await continueAfterCompletedQuiz(run);
          return;
        }
        if (await continueAfterIncorrectQuiz(run, result)) return;
        showGradedAnswers(run, result);
        previous = { result };
        target = await openQuizRetry(run, target, previous, attempt);
      }
    } catch (error) {
      if (quizRun === run) {
        quizFailureContext = run.context;
        const checkpoint = savedQuizCheckpoint();
        const keepCorrection =
          checkpoint?.stage === "retry" && Boolean(previous?.paper?.length);
        const keepReview = checkpoint?.stage === "review";
        const keepApi = checkpoint?.stage === "api";
        const keepSubmission = checkpoint?.stage === "submitted";
        if (keepCorrection || keepReview || keepApi || keepSubmission)
          GM_setValue(currentCheckpointKey(), {
            ...checkpoint,
            ...(error.quizMismatch ? { mismatch: error.quizMismatch } : {}),
            paused: true,
            expires: Date.now() + 1800000,
          });
        stopQuiz(
          "自动测验已暂停：" +
            error.message +
            (keepCorrection ? "；平台正确答案已保留，可继续修正" : "") +
            (keepSubmission ? "；答案已保留，可继续核对提交结果" : "") +
            (keepApi
              ? "；已保留 " +
                checkpoint.answers.length +
                "/" +
                checkpoint.snapshot.questions.length +
                " 题答案"
              : ""),
          keepCorrection || keepReview || keepApi || keepSubmission,
          error.logCode,
        );
        if (keepCorrection) {
          showGradedAnswers(run, previous.result);
          if (error.quizMismatch && run.preview) {
            run.preview.mismatch = error.quizMismatch;
            run.preview.platformReview = error.platformReview;
            showCapture(run.preview);
          }
        }
        if ((keepApi || keepSubmission || keepReview) && run.preview)
          showCapture(run.preview);
        const preview = run.preview;
        if (target && preview?.answers && !preview.graded && !resume) {
          quizRPC(target, "selections", { signature: preview.signature }, 2500)
            .then((result) => {
              preview.selections = result.selections;
              renderQuizAnswers(preview);
            })
            .catch(() => {});
        }
      }
    } finally {
      run.submissionAlert?.stop();
      if (run.retryTarget && run.retryTarget !== target)
        quizRPC(run.retryTarget, "release", { runId: run.id }, 2500).catch(
          () => {},
        );
      if (target)
        quizRPC(target, "release", { runId: run.id }, 2500).catch(() => {});
    }
  }

  let closeAutomaticCapture = () => {};
  function maybeAutomaticQuiz() {
    if (
      !autoQuiz ||
      quizRun ||
      !enabled ||
      !quizDetected() ||
      quizFailureContext === quizContext()
    )
      return;
    runAutomaticQuiz();
  }

  function copyScreenshot(png) {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
      return Promise.reject(new Error("当前浏览器不支持直接复制图片"));
    }
    // Build the PNG synchronously and request clipboard access in the original click event.
    // Awaiting a fetch/download first can lose the browser's user activation.
    const encoded = png.slice(png.indexOf(",") + 1);
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++)
      bytes[index] = binary.charCodeAt(index);
    const blob = new Blob([bytes], { type: "image/png" });
    return navigator.clipboard.write([
      new ClipboardItem({ "image/png": blob }),
    ]);
  }

  function getScreenshotRenderer() {
    if (screenshotRenderer) return screenshotRenderer;
    // Bundled html2canvas 1.4.1 (MIT), loaded locally without another network request.
    const module = { exports: {} };
    const exports = module.exports;
    /*!
     * html2canvas 1.4.1 <https://html2canvas.hertzen.com>
     * Copyright (c) 2022 Niklas von Hertzen <https://hertzen.com>
     * Released under MIT License
     */
    !(function (A, e) {
      "object" == typeof exports && "undefined" != typeof module
        ? (module.exports = e())
        : "function" == typeof define && define.amd
          ? define(e)
          : ((A =
              "undefined" != typeof globalThis
                ? globalThis
                : A || self).html2canvas = e());
    })(this, function () {
      "use strict";
      /*! *****************************************************************************
    Copyright (c) Microsoft Corporation.

    Permission to use, copy, modify, and/or distribute this software for any
    purpose with or without fee is hereby granted.

    THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
    REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
    AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
    INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
    LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
    OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
    PERFORMANCE OF THIS SOFTWARE.
    ***************************************************************************** */ var r =
        function (A, e) {
          return (r =
            Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array &&
              function (A, e) {
                A.__proto__ = e;
              }) ||
            function (A, e) {
              for (var t in e)
                Object.prototype.hasOwnProperty.call(e, t) && (A[t] = e[t]);
            })(A, e);
        };
      function A(A, e) {
        if ("function" != typeof e && null !== e)
          throw new TypeError(
            "Class extends value " +
              String(e) +
              " is not a constructor or null",
          );
        function t() {
          this.constructor = A;
        }
        r(A, e),
          (A.prototype =
            null === e
              ? Object.create(e)
              : ((t.prototype = e.prototype), new t()));
      }
      var h = function () {
        return (h =
          Object.assign ||
          function (A) {
            for (var e, t = 1, r = arguments.length; t < r; t++)
              for (var B in (e = arguments[t]))
                Object.prototype.hasOwnProperty.call(e, B) && (A[B] = e[B]);
            return A;
          }).apply(this, arguments);
      };
      function a(A, s, o, i) {
        return new (o = o || Promise)(function (t, e) {
          function r(A) {
            try {
              n(i.next(A));
            } catch (A) {
              e(A);
            }
          }
          function B(A) {
            try {
              n(i.throw(A));
            } catch (A) {
              e(A);
            }
          }
          function n(A) {
            var e;
            A.done
              ? t(A.value)
              : ((e = A.value) instanceof o
                  ? e
                  : new o(function (A) {
                      A(e);
                    })
                ).then(r, B);
          }
          n((i = i.apply(A, s || [])).next());
        });
      }
      function H(t, r) {
        var B,
          n,
          s,
          o = {
            label: 0,
            sent: function () {
              if (1 & s[0]) throw s[1];
              return s[1];
            },
            trys: [],
            ops: [],
          },
          A = { next: e(0), throw: e(1), return: e(2) };
        return (
          "function" == typeof Symbol &&
            (A[Symbol.iterator] = function () {
              return this;
            }),
          A
        );
        function e(e) {
          return function (A) {
            return (function (e) {
              if (B) throw new TypeError("Generator is already executing.");
              for (; o; )
                try {
                  if (
                    ((B = 1),
                    n &&
                      (s =
                        2 & e[0]
                          ? n.return
                          : e[0]
                            ? n.throw || ((s = n.return) && s.call(n), 0)
                            : n.next) &&
                      !(s = s.call(n, e[1])).done)
                  )
                    return s;
                  switch (((n = 0), (e = s ? [2 & e[0], s.value] : e)[0])) {
                    case 0:
                    case 1:
                      s = e;
                      break;
                    case 4:
                      return o.label++, { value: e[1], done: !1 };
                    case 5:
                      o.label++, (n = e[1]), (e = [0]);
                      continue;
                    case 7:
                      (e = o.ops.pop()), o.trys.pop();
                      continue;
                    default:
                      if (
                        !(s = 0 < (s = o.trys).length && s[s.length - 1]) &&
                        (6 === e[0] || 2 === e[0])
                      ) {
                        o = 0;
                        continue;
                      }
                      if (3 === e[0] && (!s || (e[1] > s[0] && e[1] < s[3]))) {
                        o.label = e[1];
                        break;
                      }
                      if (6 === e[0] && o.label < s[1]) {
                        (o.label = s[1]), (s = e);
                        break;
                      }
                      if (s && o.label < s[2]) {
                        (o.label = s[2]), o.ops.push(e);
                        break;
                      }
                      s[2] && o.ops.pop(), o.trys.pop();
                      continue;
                  }
                  e = r.call(t, o);
                } catch (A) {
                  (e = [6, A]), (n = 0);
                } finally {
                  B = s = 0;
                }
              if (5 & e[0]) throw e[1];
              return { value: e[0] ? e[1] : void 0, done: !0 };
            })([e, A]);
          };
        }
      }
      function t(A, e, t) {
        if (t || 2 === arguments.length)
          for (var r, B = 0, n = e.length; B < n; B++)
            (!r && B in e) ||
              ((r = r || Array.prototype.slice.call(e, 0, B))[B] = e[B]);
        return A.concat(r || e);
      }
      var d =
        ((B.prototype.add = function (A, e, t, r) {
          return new B(
            this.left + A,
            this.top + e,
            this.width + t,
            this.height + r,
          );
        }),
        (B.fromClientRect = function (A, e) {
          return new B(
            e.left + A.windowBounds.left,
            e.top + A.windowBounds.top,
            e.width,
            e.height,
          );
        }),
        (B.fromDOMRectList = function (A, e) {
          e = Array.from(e).find(function (A) {
            return 0 !== A.width;
          });
          return e
            ? new B(
                e.left + A.windowBounds.left,
                e.top + A.windowBounds.top,
                e.width,
                e.height,
              )
            : B.EMPTY;
        }),
        (B.EMPTY = new B(0, 0, 0, 0)),
        B);
      function B(A, e, t, r) {
        (this.left = A), (this.top = e), (this.width = t), (this.height = r);
      }
      for (
        var f = function (A, e) {
            return d.fromClientRect(A, e.getBoundingClientRect());
          },
          Q = function (A) {
            for (var e = [], t = 0, r = A.length; t < r; ) {
              var B,
                n = A.charCodeAt(t++);
              55296 <= n && n <= 56319 && t < r
                ? 56320 == (64512 & (B = A.charCodeAt(t++)))
                  ? e.push(((1023 & n) << 10) + (1023 & B) + 65536)
                  : (e.push(n), t--)
                : e.push(n);
            }
            return e;
          },
          g = function () {
            for (var A = [], e = 0; e < arguments.length; e++)
              A[e] = arguments[e];
            if (String.fromCodePoint)
              return String.fromCodePoint.apply(String, A);
            var t = A.length;
            if (!t) return "";
            for (var r = [], B = -1, n = ""; ++B < t; ) {
              var s = A[B];
              s <= 65535
                ? r.push(s)
                : ((s -= 65536), r.push(55296 + (s >> 10), (s % 1024) + 56320)),
                (B + 1 === t || 16384 < r.length) &&
                  ((n += String.fromCharCode.apply(String, r)), (r.length = 0));
            }
            return n;
          },
          e =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
          n = "undefined" == typeof Uint8Array ? [] : new Uint8Array(256),
          s = 0;
        s < e.length;
        s++
      )
        n[e.charCodeAt(s)] = s;
      for (
        var o =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
          c = "undefined" == typeof Uint8Array ? [] : new Uint8Array(256),
          i = 0;
        i < o.length;
        i++
      )
        c[o.charCodeAt(i)] = i;
      function w(A, e, t) {
        return A.slice
          ? A.slice(e, t)
          : new Uint16Array(Array.prototype.slice.call(A, e, t));
      }
      var U =
        ((l.prototype.get = function (A) {
          var e;
          if (0 <= A) {
            if (A < 55296 || (56319 < A && A <= 65535))
              return (
                (e = this.index[A >> 5]), this.data[(e = (e << 2) + (31 & A))]
              );
            if (A <= 65535)
              return (
                (e = this.index[2048 + ((A - 55296) >> 5)]),
                this.data[(e = (e << 2) + (31 & A))]
              );
            if (A < this.highStart)
              return (
                (e = this.index[(e = 2080 + (A >> 11))]),
                (e = this.index[(e += (A >> 5) & 63)]),
                this.data[(e = (e << 2) + (31 & A))]
              );
            if (A <= 1114111) return this.data[this.highValueIndex];
          }
          return this.errorValue;
        }),
        l);
      function l(A, e, t, r, B, n) {
        (this.initialValue = A),
          (this.errorValue = e),
          (this.highStart = t),
          (this.highValueIndex = r),
          (this.index = B),
          (this.data = n);
      }
      for (
        var C =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
          u = "undefined" == typeof Uint8Array ? [] : new Uint8Array(256),
          F = 0;
        F < C.length;
        F++
      )
        u[C.charCodeAt(F)] = F;
      function p(A, e, t, r) {
        var B = r[t];
        if (Array.isArray(A) ? -1 !== A.indexOf(B) : A === B)
          for (var n = t; n <= r.length; ) {
            if ((o = r[++n]) === e) return 1;
            if (o !== D) break;
          }
        if (B === D)
          for (n = t; 0 < n; ) {
            var s = r[--n];
            if (Array.isArray(A) ? -1 !== A.indexOf(s) : A === s)
              for (var o, i = t; i <= r.length; ) {
                if ((o = r[++i]) === e) return 1;
                if (o !== D) break;
              }
            if (s !== D) break;
          }
      }
      function E(A, e) {
        for (var t = A; 0 <= t; ) {
          var r = e[t];
          if (r !== D) return r;
          t--;
        }
        return 0;
      }
      function I(t, A) {
        var e = (B = (function (A, r) {
            void 0 === r && (r = "strict");
            var B = [],
              n = [],
              s = [];
            return (
              A.forEach(function (A, e) {
                var t = rA.get(A);
                if (
                  (50 < t ? (s.push(!0), (t -= 50)) : s.push(!1),
                  -1 !== ["normal", "auto", "loose"].indexOf(r) &&
                    -1 !== [8208, 8211, 12316, 12448].indexOf(A))
                )
                  return n.push(e), B.push(16);
                if (4 !== t && 11 !== t)
                  return (
                    n.push(e),
                    31 === t
                      ? B.push("strict" === r ? O : q)
                      : t === AA || 29 === t
                        ? B.push(J)
                        : 43 === t
                          ? (131072 <= A && A <= 196605) ||
                            (196608 <= A && A <= 262141)
                            ? B.push(q)
                            : B.push(J)
                          : void B.push(t)
                  );
                if (0 === e) return n.push(e), B.push(J);
                t = B[e - 1];
                return -1 === iA.indexOf(t)
                  ? (n.push(n[e - 1]), B.push(t))
                  : (n.push(e), B.push(J));
              }),
              [n, B, s]
            );
          })(
            t,
            (A = A || { lineBreak: "normal", wordBreak: "normal" }).lineBreak,
          ))[0],
          r = B[1],
          B = B[2];
        return [
          e,
          (r =
            "break-all" === A.wordBreak || "break-word" === A.wordBreak
              ? r.map(function (A) {
                  return -1 !== [R, J, AA].indexOf(A) ? q : A;
                })
              : r),
          "keep-all" === A.wordBreak
            ? B.map(function (A, e) {
                return A && 19968 <= t[e] && t[e] <= 40959;
              })
            : void 0,
        ];
      }
      var y,
        K,
        m,
        L,
        b,
        D = 10,
        v = 13,
        x = 15,
        M = 17,
        S = 18,
        T = 19,
        G = 20,
        O = 21,
        V = 22,
        k = 24,
        R = 25,
        N = 26,
        P = 27,
        X = 28,
        J = 30,
        Y = 32,
        W = 33,
        Z = 34,
        _ = 35,
        q = 37,
        j = 38,
        z = 39,
        $ = 40,
        AA = 42,
        eA = [9001, 65288],
        tA = "×",
        rA =
          ((m = (function (A) {
            var e,
              t,
              r,
              B,
              n = 0.75 * A.length,
              s = A.length,
              o = 0;
            "=" === A[A.length - 1] && (n--, "=" === A[A.length - 2] && n--);
            for (
              var n = new (
                  "undefined" != typeof ArrayBuffer &&
                  "undefined" != typeof Uint8Array &&
                  void 0 !== Uint8Array.prototype.slice
                    ? ArrayBuffer
                    : Array
                )(n),
                i = Array.isArray(n) ? n : new Uint8Array(n),
                Q = 0;
              Q < s;
              Q += 4
            )
              (e = c[A.charCodeAt(Q)]),
                (t = c[A.charCodeAt(Q + 1)]),
                (r = c[A.charCodeAt(Q + 2)]),
                (B = c[A.charCodeAt(Q + 3)]),
                (i[o++] = (e << 2) | (t >> 4)),
                (i[o++] = ((15 & t) << 4) | (r >> 2)),
                (i[o++] = ((3 & r) << 6) | (63 & B));
            return n;
          })(
            (y =
              "KwAAAAAAAAAACA4AUD0AADAgAAACAAAAAAAIABAAGABAAEgAUABYAGAAaABgAGgAYgBqAF8AZwBgAGgAcQB5AHUAfQCFAI0AlQCdAKIAqgCyALoAYABoAGAAaABgAGgAwgDKAGAAaADGAM4A0wDbAOEA6QDxAPkAAQEJAQ8BFwF1AH0AHAEkASwBNAE6AUIBQQFJAVEBWQFhAWgBcAF4ATAAgAGGAY4BlQGXAZ8BpwGvAbUBvQHFAc0B0wHbAeMB6wHxAfkBAQIJAvEBEQIZAiECKQIxAjgCQAJGAk4CVgJeAmQCbAJ0AnwCgQKJApECmQKgAqgCsAK4ArwCxAIwAMwC0wLbAjAA4wLrAvMC+AIAAwcDDwMwABcDHQMlAy0DNQN1AD0DQQNJA0kDSQNRA1EDVwNZA1kDdQB1AGEDdQBpA20DdQN1AHsDdQCBA4kDkQN1AHUAmQOhA3UAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AKYDrgN1AHUAtgO+A8YDzgPWAxcD3gPjA+sD8wN1AHUA+wMDBAkEdQANBBUEHQQlBCoEFwMyBDgEYABABBcDSARQBFgEYARoBDAAcAQzAXgEgASIBJAEdQCXBHUAnwSnBK4EtgS6BMIEyAR1AHUAdQB1AHUAdQCVANAEYABgAGAAYABgAGAAYABgANgEYADcBOQEYADsBPQE/AQEBQwFFAUcBSQFLAU0BWQEPAVEBUsFUwVbBWAAYgVgAGoFcgV6BYIFigWRBWAAmQWfBaYFYABgAGAAYABgAKoFYACxBbAFuQW6BcEFwQXHBcEFwQXPBdMF2wXjBeoF8gX6BQIGCgYSBhoGIgYqBjIGOgZgAD4GRgZMBmAAUwZaBmAAYABgAGAAYABgAGAAYABgAGAAYABgAGIGYABpBnAGYABgAGAAYABgAGAAYABgAGAAYAB4Bn8GhQZgAGAAYAB1AHcDFQSLBmAAYABgAJMGdQA9A3UAmwajBqsGqwaVALMGuwbDBjAAywbSBtIG1QbSBtIG0gbSBtIG0gbdBuMG6wbzBvsGAwcLBxMHAwcbByMHJwcsBywHMQcsB9IGOAdAB0gHTgfSBkgHVgfSBtIG0gbSBtIG0gbSBtIG0gbSBiwHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAdgAGAALAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAdbB2MHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsB2kH0gZwB64EdQB1AHUAdQB1AHUAdQB1AHUHfQdgAIUHjQd1AHUAlQedB2AAYAClB6sHYACzB7YHvgfGB3UAzgfWBzMB3gfmB1EB7gf1B/0HlQENAQUIDQh1ABUIHQglCBcDLQg1CD0IRQhNCEEDUwh1AHUAdQBbCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIaQhjCGQIZQhmCGcIaAhpCGMIZAhlCGYIZwhoCGkIYwhkCGUIZghnCGgIcAh3CHoIMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwAIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIgggwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAALAcsBywHLAcsBywHLAcsBywHLAcsB4oILAcsB44I0gaWCJ4Ipgh1AHUAqgiyCHUAdQB1AHUAdQB1AHUAdQB1AHUAtwh8AXUAvwh1AMUIyQjRCNkI4AjoCHUAdQB1AO4I9gj+CAYJDgkTCS0HGwkjCYIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiCCIIIggiAAIAAAAFAAYABgAGIAXwBgAHEAdQBFAJUAogCyAKAAYABgAEIA4ABGANMA4QDxAMEBDwE1AFwBLAE6AQEBUQF4QkhCmEKoQrhCgAHIQsAB0MLAAcABwAHAAeDC6ABoAHDCwMMAAcABwAHAAdDDGMMAAcAB6MM4wwjDWMNow3jDaABoAGgAaABoAGgAaABoAGgAaABoAGgAaABoAGgAaABoAGgAaABoAEjDqABWw6bDqABpg6gAaABoAHcDvwOPA+gAaABfA/8DvwO/A78DvwO/A78DvwO/A78DvwO/A78DvwO/A78DvwO/A78DvwO/A78DvwO/A78DvwO/A78DpcPAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcAB9cPKwkyCToJMAB1AHUAdQBCCUoJTQl1AFUJXAljCWcJawkwADAAMAAwAHMJdQB2CX4JdQCECYoJjgmWCXUAngkwAGAAYABxAHUApgn3A64JtAl1ALkJdQDACTAAMAAwADAAdQB1AHUAdQB1AHUAdQB1AHUAowYNBMUIMAAwADAAMADICcsJ0wnZCRUE4QkwAOkJ8An4CTAAMAB1AAAKvwh1AAgKDwoXCh8KdQAwACcKLgp1ADYKqAmICT4KRgowADAAdQB1AE4KMAB1AFYKdQBeCnUAZQowADAAMAAwADAAMAAwADAAMAAVBHUAbQowADAAdQC5CXUKMAAwAHwBxAijBogEMgF9CoQKiASMCpQKmgqIBKIKqgquCogEDQG2Cr4KxgrLCjAAMADTCtsKCgHjCusK8Qr5CgELMAAwADAAMAB1AIsECQsRC3UANAEZCzAAMAAwADAAMAB1ACELKQswAHUANAExCzkLdQBBC0kLMABRC1kLMAAwADAAMAAwADAAdQBhCzAAMAAwAGAAYABpC3ELdwt/CzAAMACHC4sLkwubC58Lpwt1AK4Ltgt1APsDMAAwADAAMAAwADAAMAAwAL4LwwvLC9IL1wvdCzAAMADlC+kL8Qv5C/8LSQswADAAMAAwADAAMAAwADAAMAAHDDAAMAAwADAAMAAODBYMHgx1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1ACYMMAAwADAAdQB1AHUALgx1AHUAdQB1AHUAdQA2DDAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwAHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AD4MdQBGDHUAdQB1AHUAdQB1AEkMdQB1AHUAdQB1AFAMMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwAHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQBYDHUAdQB1AF8MMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUA+wMVBGcMMAAwAHwBbwx1AHcMfwyHDI8MMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAYABgAJcMMAAwADAAdQB1AJ8MlQClDDAAMACtDCwHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsB7UMLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHdQB1AHUAdQB1AHUAdQB1AHUAdQB1AHUAdQB1AA0EMAC9DDAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAsBywHLAcsBywHLAcsBywHLQcwAMEMyAwsBywHLAcsBywHLAcsBywHLAcsBywHzAwwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwAHUAdQB1ANQM2QzhDDAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMABgAGAAYABgAGAAYABgAOkMYADxDGAA+AwADQYNYABhCWAAYAAODTAAMAAwADAAFg1gAGAAHg37AzAAMAAwADAAYABgACYNYAAsDTQNPA1gAEMNPg1LDWAAYABgAGAAYABgAGAAYABgAGAAUg1aDYsGVglhDV0NcQBnDW0NdQ15DWAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAlQCBDZUAiA2PDZcNMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAnw2nDTAAMAAwADAAMAAwAHUArw23DTAAMAAwADAAMAAwADAAMAAwADAAMAB1AL8NMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAB1AHUAdQB1AHUAdQDHDTAAYABgAM8NMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAA1w11ANwNMAAwAD0B5A0wADAAMAAwADAAMADsDfQN/A0EDgwOFA4wABsOMAAwADAAMAAwADAAMAAwANIG0gbSBtIG0gbSBtIG0gYjDigOwQUuDsEFMw7SBjoO0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIGQg5KDlIOVg7SBtIGXg5lDm0OdQ7SBtIGfQ6EDooOjQ6UDtIGmg6hDtIG0gaoDqwO0ga0DrwO0gZgAGAAYADEDmAAYAAkBtIGzA5gANIOYADaDokO0gbSBt8O5w7SBu8O0gb1DvwO0gZgAGAAxA7SBtIG0gbSBtIGYABgAGAAYAAED2AAsAUMD9IG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIGFA8sBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAccD9IGLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHJA8sBywHLAcsBywHLAccDywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywPLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAc0D9IG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIGLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAccD9IG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIGFA8sBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHLAcsBywHPA/SBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gbSBtIG0gYUD0QPlQCVAJUAMAAwADAAMACVAJUAlQCVAJUAlQCVAEwPMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAA//8EAAQABAAEAAQABAAEAAQABAANAAMAAQABAAIABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQACgATABcAHgAbABoAHgAXABYAEgAeABsAGAAPABgAHABLAEsASwBLAEsASwBLAEsASwBLABgAGAAeAB4AHgATAB4AUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQABYAGwASAB4AHgAeAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAWAA0AEQAeAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAAQABAAEAAQABAAFAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAJABYAGgAbABsAGwAeAB0AHQAeAE8AFwAeAA0AHgAeABoAGwBPAE8ADgBQAB0AHQAdAE8ATwAXAE8ATwBPABYAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAFAAUABQAFAAUABQAFAAUAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAFAAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAeAB4AHgAeAFAATwBAAE8ATwBPAEAATwBQAFAATwBQAB4AHgAeAB4AHgAeAB0AHQAdAB0AHgAdAB4ADgBQAFAAUABQAFAAHgAeAB4AHgAeAB4AHgBQAB4AUAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4ABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAJAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAkACQAJAAkACQAJAAkABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAeAB4AHgAeAFAAHgAeAB4AKwArAFAAUABQAFAAGABQACsAKwArACsAHgAeAFAAHgBQAFAAUAArAFAAKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4ABAAEAAQABAAEAAQABAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAUAAeAB4AHgAeAB4AHgBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAYAA0AKwArAB4AHgAbACsABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQADQAEAB4ABAAEAB4ABAAEABMABAArACsAKwArACsAKwArACsAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAKwArACsAKwBWAFYAVgBWAB4AHgArACsAKwArACsAKwArACsAKwArACsAHgAeAB4AHgAeAB4AHgAeAB4AGgAaABoAGAAYAB4AHgAEAAQABAAEAAQABAAEAAQABAAEAAQAEwAEACsAEwATAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABABLAEsASwBLAEsASwBLAEsASwBLABoAGQAZAB4AUABQAAQAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQABMAUAAEAAQABAAEAAQABAAEAB4AHgAEAAQABAAEAAQABABQAFAABAAEAB4ABAAEAAQABABQAFAASwBLAEsASwBLAEsASwBLAEsASwBQAFAAUAAeAB4AUAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwAeAFAABABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQABAAEAFAAKwArACsAKwArACsAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQAUABQAB4AHgAYABMAUAArACsABAAbABsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAFAABAAEAAQABAAEAFAABAAEAAQAUAAEAAQABAAEAAQAKwArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAArACsAHgArAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwArACsAKwArACsAKwArAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAB4ABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAUAAEAAQABAAEAAQABAAEAFAAUABQAFAAUABQAFAAUABQAFAABAAEAA0ADQBLAEsASwBLAEsASwBLAEsASwBLAB4AUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAArAFAAUABQAFAAUABQAFAAUAArACsAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAUAArACsAKwBQAFAAUABQACsAKwAEAFAABAAEAAQABAAEAAQABAArACsABAAEACsAKwAEAAQABABQACsAKwArACsAKwArACsAKwAEACsAKwArACsAUABQACsAUABQAFAABAAEACsAKwBLAEsASwBLAEsASwBLAEsASwBLAFAAUAAaABoAUABQAFAAUABQAEwAHgAbAFAAHgAEACsAKwAEAAQABAArAFAAUABQAFAAUABQACsAKwArACsAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAUABQACsAUABQACsAUABQACsAKwAEACsABAAEAAQABAAEACsAKwArACsABAAEACsAKwAEAAQABAArACsAKwAEACsAKwArACsAKwArACsAUABQAFAAUAArAFAAKwArACsAKwArACsAKwBLAEsASwBLAEsASwBLAEsASwBLAAQABABQAFAAUAAEAB4AKwArACsAKwArACsAKwArACsAKwAEAAQABAArAFAAUABQAFAAUABQAFAAUABQACsAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAUABQACsAUABQAFAAUABQACsAKwAEAFAABAAEAAQABAAEAAQABAAEACsABAAEAAQAKwAEAAQABAArACsAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAABAAEACsAKwBLAEsASwBLAEsASwBLAEsASwBLAB4AGwArACsAKwArACsAKwArAFAABAAEAAQABAAEAAQAKwAEAAQABAArAFAAUABQAFAAUABQAFAAUAArACsAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABAArACsABAAEACsAKwAEAAQABAArACsAKwArACsAKwArAAQABAAEACsAKwArACsAUABQACsAUABQAFAABAAEACsAKwBLAEsASwBLAEsASwBLAEsASwBLAB4AUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArAAQAUAArAFAAUABQAFAAUABQACsAKwArAFAAUABQACsAUABQAFAAUAArACsAKwBQAFAAKwBQACsAUABQACsAKwArAFAAUAArACsAKwBQAFAAUAArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArAAQABAAEAAQABAArACsAKwAEAAQABAArAAQABAAEAAQAKwArAFAAKwArACsAKwArACsABAArACsAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAUABQAFAAHgAeAB4AHgAeAB4AGwAeACsAKwArACsAKwAEAAQABAAEAAQAUABQAFAAUABQAFAAUABQACsAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAUAAEAAQABAAEAAQABAAEACsABAAEAAQAKwAEAAQABAAEACsAKwArACsAKwArACsABAAEACsAUABQAFAAKwArACsAKwArAFAAUAAEAAQAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAKwAOAFAAUABQAFAAUABQAFAAHgBQAAQABAAEAA4AUABQAFAAUABQAFAAUABQACsAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAKwArAAQAUAAEAAQABAAEAAQABAAEACsABAAEAAQAKwAEAAQABAAEACsAKwArACsAKwArACsABAAEACsAKwArACsAKwArACsAUAArAFAAUAAEAAQAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwBQAFAAKwArACsAKwArACsAKwArACsAKwArACsAKwAEAAQABAAEAFAAUABQAFAAUABQAFAAUABQACsAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAFAABAAEAAQABAAEAAQABAArAAQABAAEACsABAAEAAQABABQAB4AKwArACsAKwBQAFAAUAAEAFAAUABQAFAAUABQAFAAUABQAFAABAAEACsAKwBLAEsASwBLAEsASwBLAEsASwBLAFAAUABQAFAAUABQAFAAUABQABoAUABQAFAAUABQAFAAKwAEAAQABAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQACsAUAArACsAUABQAFAAUABQAFAAUAArACsAKwAEACsAKwArACsABAAEAAQABAAEAAQAKwAEACsABAAEAAQABAAEAAQABAAEACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArAAQABAAeACsAKwArACsAKwArACsAKwArACsAKwArAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXAAqAFwAXAAqACoAKgAqACoAKgAqACsAKwArACsAGwBcAFwAXABcAFwAXABcACoAKgAqACoAKgAqACoAKgAeAEsASwBLAEsASwBLAEsASwBLAEsADQANACsAKwArACsAKwBcAFwAKwBcACsAXABcAFwAXABcACsAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcACsAXAArAFwAXABcAFwAXABcAFwAXABcAFwAKgBcAFwAKgAqACoAKgAqACoAKgAqACoAXAArACsAXABcAFwAXABcACsAXAArACoAKgAqACoAKgAqACsAKwBLAEsASwBLAEsASwBLAEsASwBLACsAKwBcAFwAXABcAFAADgAOAA4ADgAeAA4ADgAJAA4ADgANAAkAEwATABMAEwATAAkAHgATAB4AHgAeAAQABAAeAB4AHgAeAB4AHgBLAEsASwBLAEsASwBLAEsASwBLAFAAUABQAFAAUABQAFAAUABQAFAADQAEAB4ABAAeAAQAFgARABYAEQAEAAQAUABQAFAAUABQAFAAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQADQAEAAQABAAEAAQADQAEAAQAUABQAFAAUABQAAQABAAEAAQABAAEAAQABAAEAAQABAArAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAArAA0ADQAeAB4AHgAeAB4AHgAEAB4AHgAeAB4AHgAeACsAHgAeAA4ADgANAA4AHgAeAB4AHgAeAAkACQArACsAKwArACsAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgBcAEsASwBLAEsASwBLAEsASwBLAEsADQANAB4AHgAeAB4AXABcAFwAXABcAFwAKgAqACoAKgBcAFwAXABcACoAKgAqAFwAKgAqACoAXABcACoAKgAqACoAKgAqACoAXABcAFwAKgAqACoAKgBcAFwAXABcAFwAXABcAFwAXABcAFwAXABcACoAKgAqACoAKgAqACoAKgAqACoAKgAqAFwAKgBLAEsASwBLAEsASwBLAEsASwBLACoAKgAqACoAKgAqAFAAUABQAFAAUABQACsAUAArACsAKwArACsAUAArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAHgBQAFAAUABQAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFAAUABQAFAAUABQAFAAUABQACsAUABQAFAAUAArACsAUABQAFAAUABQAFAAUAArAFAAKwBQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAKwArAFAAUABQAFAAUABQAFAAKwBQACsAUABQAFAAUAArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsABAAEAAQAHgANAB4AHgAeAB4AHgAeAB4AUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwBQAFAAUABQAFAAUAArACsADQBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAHgAeAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAANAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAWABEAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAA0ADQANAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAAQABAAEACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAANAA0AKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUAArAAQABAArACsAKwArACsAKwArACsAKwArACsAKwBcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqAA0ADQAVAFwADQAeAA0AGwBcACoAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwAeAB4AEwATAA0ADQAOAB4AEwATAB4ABAAEAAQACQArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAFAAUABQAFAAUAAEAAQAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQAUAArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwAEAAQABAAEAAQABAAEAAQABAAEAAQABAArACsAKwArAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsAKwArACsAHgArACsAKwATABMASwBLAEsASwBLAEsASwBLAEsASwBcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXAArACsAXABcAFwAXABcACsAKwArACsAKwArACsAKwArACsAKwBcAFwAXABcAFwAXABcAFwAXABcAFwAXAArACsAKwArAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAXAArACsAKwAqACoAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABAArACsAHgAeAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcACoAKgAqACoAKgAqACoAKgAqACoAKwAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKwArAAQASwBLAEsASwBLAEsASwBLAEsASwArACsAKwArACsAKwBLAEsASwBLAEsASwBLAEsASwBLACsAKwArACsAKwArACoAKgAqACoAKgAqACoAXAAqACoAKgAqACoAKgArACsABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsABAAEAAQABAAEAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABABQAFAAUABQAFAAUABQACsAKwArACsASwBLAEsASwBLAEsASwBLAEsASwANAA0AHgANAA0ADQANAB4AHgAeAB4AHgAeAB4AHgAeAB4ABAAEAAQABAAEAAQABAAEAAQAHgAeAB4AHgAeAB4AHgAeAB4AKwArACsABAAEAAQAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABABQAFAASwBLAEsASwBLAEsASwBLAEsASwBQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsAKwArACsAKwArACsAKwAeAB4AHgAeAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsAKwArAA0ADQANAA0ADQBLAEsASwBLAEsASwBLAEsASwBLACsAKwArAFAAUABQAEsASwBLAEsASwBLAEsASwBLAEsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAA0ADQBQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwBQAFAAUAAeAB4AHgAeAB4AHgAeAB4AKwArACsAKwArACsAKwArAAQABAAEAB4ABAAEAAQABAAEAAQABAAEAAQABAAEAAQABABQAFAAUABQAAQAUABQAFAAUABQAFAABABQAFAABAAEAAQAUAArACsAKwArACsABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsABAAEAAQABAAEAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwArAFAAUABQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAKwBQACsAUAArAFAAKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeACsAKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArAB4AHgAeAB4AHgAeAB4AHgBQAB4AHgAeAFAAUABQACsAHgAeAB4AHgAeAB4AHgAeAB4AHgBQAFAAUABQACsAKwAeAB4AHgAeAB4AHgArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwArAFAAUABQACsAHgAeAB4AHgAeAB4AHgAOAB4AKwANAA0ADQANAA0ADQANAAkADQANAA0ACAAEAAsABAAEAA0ACQANAA0ADAAdAB0AHgAXABcAFgAXABcAFwAWABcAHQAdAB4AHgAUABQAFAANAAEAAQAEAAQABAAEAAQACQAaABoAGgAaABoAGgAaABoAHgAXABcAHQAVABUAHgAeAB4AHgAeAB4AGAAWABEAFQAVABUAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4ADQAeAA0ADQANAA0AHgANAA0ADQAHAB4AHgAeAB4AKwAEAAQABAAEAAQABAAEAAQABAAEAFAAUAArACsATwBQAFAAUABQAFAAHgAeAB4AFgARAE8AUABPAE8ATwBPAFAAUABQAFAAUAAeAB4AHgAWABEAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArABsAGwAbABsAGwAbABsAGgAbABsAGwAbABsAGwAbABsAGwAbABsAGwAbABsAGgAbABsAGwAbABoAGwAbABoAGwAbABsAGwAbABsAGwAbABsAGwAbABsAGwAbABsAGwAbAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAHgAeAFAAGgAeAB0AHgBQAB4AGgAeAB4AHgAeAB4AHgAeAB4AHgBPAB4AUAAbAB4AHgBQAFAAUABQAFAAHgAeAB4AHQAdAB4AUAAeAFAAHgBQAB4AUABPAFAAUAAeAB4AHgAeAB4AHgAeAFAAUABQAFAAUAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAFAAHgBQAFAAUABQAE8ATwBQAFAAUABQAFAATwBQAFAATwBQAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAFAAUABQAFAATwBPAE8ATwBPAE8ATwBPAE8ATwBQAFAAUABQAFAAUABQAFAAUAAeAB4AUABQAFAAUABPAB4AHgArACsAKwArAB0AHQAdAB0AHQAdAB0AHQAdAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB0AHgAdAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAB4AHQAdAB4AHgAeAB0AHQAeAB4AHQAeAB4AHgAdAB4AHQAbABsAHgAdAB4AHgAeAB4AHQAeAB4AHQAdAB0AHQAeAB4AHQAeAB0AHgAdAB0AHQAdAB0AHQAeAB0AHgAeAB4AHgAeAB0AHQAdAB0AHgAeAB4AHgAdAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAB4AHgAeAB0AHgAeAB4AHgAeAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAB0AHgAeAB0AHQAdAB0AHgAeAB0AHQAeAB4AHQAdAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB0AHQAeAB4AHQAdAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHQAeAB4AHgAdAB4AHgAeAB4AHgAeAB4AHQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AFAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeABYAEQAWABEAHgAeAB4AHgAeAB4AHQAeAB4AHgAeAB4AHgAeACUAJQAeAB4AHgAeAB4AHgAeAB4AHgAWABEAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AJQAlACUAJQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAFAAHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHgAeAB4AHgAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAeAB4AHQAdAB0AHQAeAB4AHgAeAB4AHgAeAB4AHgAeAB0AHQAeAB0AHQAdAB0AHQAdAB0AHgAeAB4AHgAeAB4AHgAeAB0AHQAeAB4AHQAdAB4AHgAeAB4AHQAdAB4AHgAeAB4AHQAdAB0AHgAeAB0AHgAeAB0AHQAdAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAB0AHQAdAB4AHgAeAB4AHgAeAB4AHgAeAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAlACUAJQAlAB4AHQAdAB4AHgAdAB4AHgAeAB4AHQAdAB4AHgAeAB4AJQAlAB0AHQAlAB4AJQAlACUAIAAlACUAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAlACUAJQAeAB4AHgAeAB0AHgAdAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAB0AHgAdAB0AHQAeAB0AJQAdAB0AHgAdAB0AHgAdAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeACUAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHQAdAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAlACUAJQAlACUAJQAlACUAJQAlACUAJQAdAB0AHQAdACUAHgAlACUAJQAdACUAJQAdAB0AHQAlACUAHQAdACUAHQAdACUAJQAlAB4AHQAeAB4AHgAeAB0AHQAlAB0AHQAdAB0AHQAdACUAJQAlACUAJQAdACUAJQAgACUAHQAdACUAJQAlACUAJQAlACUAJQAeAB4AHgAlACUAIAAgACAAIAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB0AHgAeAB4AFwAXABcAFwAXABcAHgATABMAJQAeAB4AHgAWABEAFgARABYAEQAWABEAFgARABYAEQAWABEATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeABYAEQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAWABEAFgARABYAEQAWABEAFgARAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AFgARABYAEQAWABEAFgARABYAEQAWABEAFgARABYAEQAWABEAFgARABYAEQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAWABEAFgARAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AFgARAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAdAB0AHQAdAB0AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AUABQAFAAUAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAEAAQABAAeAB4AKwArACsAKwArABMADQANAA0AUAATAA0AUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAUAANACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAEAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQACsAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXAA0ADQANAA0ADQANAA0ADQAeAA0AFgANAB4AHgAXABcAHgAeABcAFwAWABEAFgARABYAEQAWABEADQANAA0ADQATAFAADQANAB4ADQANAB4AHgAeAB4AHgAMAAwADQANAA0AHgANAA0AFgANAA0ADQANAA0ADQANAA0AHgANAB4ADQANAB4AHgAeACsAKwArACsAKwArACsAKwArACsAKwArACsAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACsAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAKwArACsAKwArACsAKwArACsAKwArACsAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAlACUAJQAlACUAJQAlACUAJQAlACUAJQArACsAKwArAA0AEQARACUAJQBHAFcAVwAWABEAFgARABYAEQAWABEAFgARACUAJQAWABEAFgARABYAEQAWABEAFQAWABEAEQAlAFcAVwBXAFcAVwBXAFcAVwBXAAQABAAEAAQABAAEACUAVwBXAFcAVwA2ACUAJQBXAFcAVwBHAEcAJQAlACUAKwBRAFcAUQBXAFEAVwBRAFcAUQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFEAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBRAFcAUQBXAFEAVwBXAFcAVwBXAFcAUQBXAFcAVwBXAFcAVwBRAFEAKwArAAQABAAVABUARwBHAFcAFQBRAFcAUQBXAFEAVwBRAFcAUQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFEAVwBRAFcAUQBXAFcAVwBXAFcAVwBRAFcAVwBXAFcAVwBXAFEAUQBXAFcAVwBXABUAUQBHAEcAVwArACsAKwArACsAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAKwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAKwAlACUAVwBXAFcAVwAlACUAJQAlACUAJQAlACUAJQAlACsAKwArACsAKwArACsAKwArACsAKwArAFEAUQBRAFEAUQBRAFEAUQBRAFEAUQBRAFEAUQBRAFEAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQArAFcAVwBXAFcAVwBXAFcAVwBXAFcAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQBPAE8ATwBPAE8ATwBPAE8AJQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXACUAJQAlAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAEcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAKwArACsAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAADQATAA0AUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABLAEsASwBLAEsASwBLAEsASwBLAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAFAABAAEAAQABAAeAAQABAAEAAQABAAEAAQABAAEAAQAHgBQAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AUABQAAQABABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAeAA0ADQANAA0ADQArACsAKwArACsAKwArACsAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAFAAUABQAFAAUABQAFAAUABQAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AUAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgBQAB4AHgAeAB4AHgAeAFAAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAHgAeAB4AHgAeAB4AHgAeAB4AKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAeAB4AUABQAFAAUABQAFAAUABQAFAAUABQAAQAUABQAFAABABQAFAAUABQAAQAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABAAeAB4AHgAeAAQAKwArACsAUABQAFAAUABQAFAAHgAeABoAHgArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAADgAOABMAEwArACsAKwArACsAKwArACsABAAEAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABAAEACsAKwArACsAKwArACsAKwANAA0ASwBLAEsASwBLAEsASwBLAEsASwArACsAKwArACsAKwAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABABQAFAAUABQAFAAUAAeAB4AHgBQAA4AUABQAAQAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAA0ADQBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAKwArACsAKwArACsAKwArACsAKwArAB4AWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYAFgAWABYACsAKwArAAQAHgAeAB4AHgAeAB4ADQANAA0AHgAeAB4AHgArAFAASwBLAEsASwBLAEsASwBLAEsASwArACsAKwArAB4AHgBcAFwAXABcAFwAKgBcAFwAXABcAFwAXABcAFwAXABcAEsASwBLAEsASwBLAEsASwBLAEsAXABcAFwAXABcACsAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsAKwArACsAKwArACsAKwArAFAAUABQAAQAUABQAFAAUABQAFAAUABQAAQABAArACsASwBLAEsASwBLAEsASwBLAEsASwArACsAHgANAA0ADQBcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAKgAqACoAXAAqACoAKgBcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXAAqAFwAKgAqACoAXABcACoAKgBcAFwAXABcAFwAKgAqAFwAKgBcACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFwAXABcACoAKgBQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAA0ADQBQAFAAUAAEAAQAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUAArACsAUABQAFAAUABQAFAAKwArAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAHgAeACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQADQAEAAQAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAVABVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBUAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVAFUAVQBVACsAKwArACsAKwArACsAKwArACsAKwArAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAWQBZAFkAKwArACsAKwBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAWgBaAFoAKwArACsAKwAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXACUAJQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAJQAlACUAJQAlACUAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAKwArACsAKwArAFYABABWAFYAVgBWAFYAVgBWAFYAVgBWAB4AVgBWAFYAVgBWAFYAVgBWAFYAVgBWAFYAVgArAFYAVgBWAFYAVgArAFYAKwBWAFYAKwBWAFYAKwBWAFYAVgBWAFYAVgBWAFYAVgBWAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAEQAWAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUAAaAB4AKwArAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAGAARABEAGAAYABMAEwAWABEAFAArACsAKwArACsAKwAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACUAJQAlACUAJQAWABEAFgARABYAEQAWABEAFgARABYAEQAlACUAFgARACUAJQAlACUAJQAlACUAEQAlABEAKwAVABUAEwATACUAFgARABYAEQAWABEAJQAlACUAJQAlACUAJQAlACsAJQAbABoAJQArACsAKwArAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArAAcAKwATACUAJQAbABoAJQAlABYAEQAlACUAEQAlABEAJQBXAFcAVwBXAFcAVwBXAFcAVwBXABUAFQAlACUAJQATACUAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXABYAJQARACUAJQAlAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwAWACUAEQAlABYAEQARABYAEQARABUAVwBRAFEAUQBRAFEAUQBRAFEAUQBRAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAEcARwArACsAVwBXAFcAVwBXAFcAKwArAFcAVwBXAFcAVwBXACsAKwBXAFcAVwBXAFcAVwArACsAVwBXAFcAKwArACsAGgAbACUAJQAlABsAGwArAB4AHgAeAB4AHgAeAB4AKwArACsAKwArACsAKwArACsAKwAEAAQABAAQAB0AKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsADQANAA0AKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArAB4AHgAeAB4AHgAeAB4AHgAeAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgBQAFAAHgAeAB4AKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAAQAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAEAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAA0AUABQAFAAUAArACsAKwArAFAAUABQAFAAUABQAFAAUAANAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArACsAKwAeACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAKwArAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUAArACsAKwBQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwANAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAeAB4AUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUAArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArAA0AUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwAeAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAUABQAFAAUABQAAQABAAEACsABAAEACsAKwArACsAKwAEAAQABAAEAFAAUABQAFAAKwBQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArAAQABAAEACsAKwArACsABABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAA0ADQANAA0ADQANAA0ADQAeACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAeAFAAUABQAFAAUABQAFAAUAAeAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAArACsAKwArAFAAUABQAFAAUAANAA0ADQANAA0ADQAUACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsADQANAA0ADQANAA0ADQBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAB4AHgAeAB4AKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArAFAAUABQAFAAUABQAAQABAAEAAQAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUAArAAQABAANACsAKwBQAFAAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAAQABAAEAAQABAAEAAQABAAEAAQABABQAFAAUABQAB4AHgAeAB4AHgArACsAKwArACsAKwAEAAQABAAEAAQABAAEAA0ADQAeAB4AHgAeAB4AKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsABABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAQABAAEAAQABAAEAAQABAAEAAQABAAeAB4AHgANAA0ADQANACsAKwArACsAKwArACsAKwArACsAKwAeACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwArACsAKwBLAEsASwBLAEsASwBLAEsASwBLACsAKwArACsAKwArAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEACsASwBLAEsASwBLAEsASwBLAEsASwANAA0ADQANAFAABAAEAFAAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAeAA4AUAArACsAKwArACsAKwArACsAKwAEAFAAUABQAFAADQANAB4ADQAEAAQABAAEAB4ABAAEAEsASwBLAEsASwBLAEsASwBLAEsAUAAOAFAADQANAA0AKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQABAANAA0AHgANAA0AHgAEACsAUABQAFAAUABQAFAAUAArAFAAKwBQAFAAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAA0AKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsABAAEAAQABAArAFAAUABQAFAAUABQAFAAUAArACsAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAUABQACsAUABQAFAAUABQACsABAAEAFAABAAEAAQABAAEAAQABAArACsABAAEACsAKwAEAAQABAArACsAUAArACsAKwArACsAKwAEACsAKwArACsAKwBQAFAAUABQAFAABAAEACsAKwAEAAQABAAEAAQABAAEACsAKwArAAQABAAEAAQABAArACsAKwArACsAKwArACsAKwArACsABAAEAAQABAAEAAQABABQAFAAUABQAA0ADQANAA0AHgBLAEsASwBLAEsASwBLAEsASwBLAA0ADQArAB4ABABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAEAAQABAAEAFAAUAAeAFAAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAArACsABAAEAAQABAAEAAQABAAEAAQADgANAA0AEwATAB4AHgAeAA0ADQANAA0ADQANAA0ADQANAA0ADQANAA0ADQANAFAAUABQAFAABAAEACsAKwAEAA0ADQAeAFAAKwArACsAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAFAAKwArACsAKwArACsAKwBLAEsASwBLAEsASwBLAEsASwBLACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAXABcAFwAKwArACoAKgAqACoAKgAqACoAKgAqACoAKgAqACoAKgAqACsAKwArACsASwBLAEsASwBLAEsASwBLAEsASwBcAFwADQANAA0AKgBQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAeACsAKwArACsASwBLAEsASwBLAEsASwBLAEsASwBQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAKwArAFAAKwArAFAAUABQAFAAUABQAFAAUAArAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQAKwAEAAQAKwArAAQABAAEAAQAUAAEAFAABAAEAA0ADQANACsAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAArACsABAAEAAQABAAEAAQABABQAA4AUAAEACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAABAAEAAQABAAEAAQABAAEAAQABABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAFAABAAEAAQABAAOAB4ADQANAA0ADQAOAB4ABAArACsAKwArACsAKwArACsAUAAEAAQABAAEAAQABAAEAAQABAAEAAQAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAA0ADQANAFAADgAOAA4ADQANACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAEAAQABAAEACsABAAEAAQABAAEAAQABAAEAFAADQANAA0ADQANACsAKwArACsAKwArACsAKwArACsASwBLAEsASwBLAEsASwBLAEsASwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwAOABMAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAArAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQACsAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAArACsAKwAEACsABAAEACsABAAEAAQABAAEAAQABABQAAQAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAUABQAFAAUABQAFAAKwBQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQAKwAEAAQAKwAEAAQABAAEAAQAUAArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAABAAEAAQABAAeAB4AKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAB4AHgAeAB4AHgAeAB4AHgAaABoAGgAaAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAKwArACsAKwArACsAKwArACsAKwArAA0AUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsADQANAA0ADQANACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAASABIAEgAQwBDAEMAUABQAFAAUABDAFAAUABQAEgAQwBIAEMAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAASABDAEMAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwAJAAkACQAJAAkACQAJABYAEQArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABIAEMAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwANAA0AKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArAAQABAAEAAQABAANACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEAA0ADQANAB4AHgAeAB4AHgAeAFAAUABQAFAADQAeACsAKwArACsAKwArACsAKwArACsASwBLAEsASwBLAEsASwBLAEsASwArAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAANAA0AHgAeACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwAEAFAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAKwArACsAKwArACsAKwAEAAQABAAEAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAARwBHABUARwAJACsAKwArACsAKwArACsAKwArACsAKwAEAAQAKwArACsAKwArACsAKwArACsAKwArACsAKwArAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXACsAKwArACsAKwArACsAKwBXAFcAVwBXAFcAVwBXAFcAVwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUQBRAFEAKwArACsAKwArACsAKwArACsAKwArACsAKwBRAFEAUQBRACsAKwArACsAKwArACsAKwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUAArACsAHgAEAAQADQAEAAQABAAEACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAKwArACsAKwArACsAKwArAB4AHgAeAB4AHgAeAB4AKwArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAAQABAAEAAQABAAeAB4AHgAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAB4AHgAEAAQABAAEAAQABAAEAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4ABAAEAAQABAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4ABAAEAAQAHgArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwArACsAKwArACsAKwArACsAKwArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAKwArACsAKwArACsAKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwBQAFAAKwArAFAAKwArAFAAUAArACsAUABQAFAAUAArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeACsAUAArAFAAUABQAFAAUABQAFAAKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwBQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAHgAeAFAAUABQAFAAUAArAFAAKwArACsAUABQAFAAUABQAFAAUAArAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAHgBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgBQAFAAUABQAFAAUABQAFAAUABQAFAAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAB4AHgAeAB4AHgAeAB4AHgAeACsAKwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAEsASwBLAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAeAB4AHgAeAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAeAB4AHgAeAB4AHgAeAB4ABAAeAB4AHgAeAB4AHgAeAB4AHgAeAAQAHgAeAA0ADQANAA0AHgArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAEAAQABAAEAAQAKwAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAAQABAAEAAQABAAEAAQAKwAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAKwArAAQABAAEAAQABAAEAAQAKwAEAAQAKwAEAAQABAAEAAQAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwAEAAQABAAEAAQABAAEAFAAUABQAFAAUABQAFAAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwBQAB4AKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArABsAUABQAFAAUABQACsAKwBQAFAAUABQAFAAUABQAFAAUAAEAAQABAAEAAQABAAEACsAKwArACsAKwArACsAKwArAB4AHgAeAB4ABAAEAAQABAAEAAQABABQACsAKwArACsASwBLAEsASwBLAEsASwBLAEsASwArACsAKwArABYAFgArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAGgBQAFAAUAAaAFAAUABQAFAAKwArACsAKwArACsAKwArACsAKwArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAeAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQACsAKwBQAFAAUABQACsAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwBQAFAAKwBQACsAKwBQACsAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAKwBQACsAUAArACsAKwArACsAKwBQACsAKwArACsAUAArAFAAKwBQACsAUABQAFAAKwBQAFAAKwBQACsAKwBQACsAUAArAFAAKwBQACsAUAArAFAAUAArAFAAKwArAFAAUABQAFAAKwBQAFAAUABQAFAAUABQACsAUABQAFAAUAArAFAAUABQAFAAKwBQACsAUABQAFAAUABQAFAAUABQAFAAUAArAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAArACsAKwArACsAUABQAFAAKwBQAFAAUABQAFAAKwBQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwAeAB4AKwArACsAKwArACsAKwArACsAKwArACsAKwArAE8ATwBPAE8ATwBPAE8ATwBPAE8ATwBPAE8AJQAlACUAHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHgAeAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB4AHgAeACUAJQAlAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAdAB0AHQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQApACkAKQApACkAKQApACkAKQApACkAKQApACkAKQApACkAKQApACkAKQApACkAKQApACkAJQAlACUAJQAlACAAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAeAB4AJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlAB4AHgAlACUAJQAlACUAHgAlACUAJQAlACUAIAAgACAAJQAlACAAJQAlACAAIAAgACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACEAIQAhACEAIQAlACUAIAAgACUAJQAgACAAIAAgACAAIAAgACAAIAAgACAAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAJQAlACUAIAAlACUAJQAlACAAIAAgACUAIAAgACAAJQAlACUAJQAlACUAJQAgACUAIAAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAHgAlAB4AJQAeACUAJQAlACUAJQAgACUAJQAlACUAHgAlAB4AHgAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlAB4AHgAeAB4AHgAeAB4AJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAeAB4AHgAeAB4AHgAeAB4AHgAeACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACAAIAAlACUAJQAlACAAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACAAJQAlACUAJQAgACAAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAHgAeAB4AHgAeAB4AHgAeACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAeAB4AHgAeAB4AHgAlACUAJQAlACUAJQAlACAAIAAgACUAJQAlACAAIAAgACAAIAAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeABcAFwAXABUAFQAVAB4AHgAeAB4AJQAlACUAIAAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACAAIAAgACUAJQAlACUAJQAlACUAJQAlACAAJQAlACUAJQAlACUAJQAlACUAJQAlACAAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AJQAlACUAJQAlACUAJQAlACUAJQAlACUAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AJQAlACUAJQAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeACUAJQAlACUAJQAlACUAJQAeAB4AHgAeAB4AHgAeAB4AHgAeACUAJQAlACUAJQAlAB4AHgAeAB4AHgAeAB4AHgAlACUAJQAlACUAJQAlACUAHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAgACUAJQAgACUAJQAlACUAJQAlACUAJQAgACAAIAAgACAAIAAgACAAJQAlACUAJQAlACUAIAAlACUAJQAlACUAJQAlACUAJQAgACAAIAAgACAAIAAgACAAIAAgACUAJQAgACAAIAAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAgACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACAAIAAlACAAIAAlACAAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAgACAAIAAlACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAJQAlAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AKwAeAB4AHgAeAB4AHgAeAB4AHgAeAB4AHgArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAEsASwBLAEsASwBLAEsASwBLAEsAKwArACsAKwArACsAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAKwArAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXACUAJQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwAlACUAJQAlACUAJQAlACUAJQAlACUAVwBXACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQBXAFcAVwBXAFcAVwBXAFcAVwBXAFcAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAJQAlACUAKwAEACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArACsAKwArAA=="),
          )),
          (L = Array.isArray(m)
            ? (function (A) {
                for (var e = A.length, t = [], r = 0; r < e; r += 4)
                  t.push(
                    (A[r + 3] << 24) |
                      (A[r + 2] << 16) |
                      (A[r + 1] << 8) |
                      A[r],
                  );
                return t;
              })(m)
            : new Uint32Array(m)),
          (b = Array.isArray(m)
            ? (function (A) {
                for (var e = A.length, t = [], r = 0; r < e; r += 2)
                  t.push((A[r + 1] << 8) | A[r]);
                return t;
              })(m)
            : new Uint16Array(m)),
          (y = w(b, 12, L[4] / 2)),
          (K =
            2 === L[5]
              ? w(b, (24 + L[4]) / 2)
              : ((m = L),
                (b = Math.ceil((24 + L[4]) / 4)),
                m.slice
                  ? m.slice(b, K)
                  : new Uint32Array(Array.prototype.slice.call(m, b, K)))),
          new U(L[0], L[1], L[2], L[3], y, K)),
        BA = [J, 36],
        nA = [1, 2, 3, 5],
        sA = [D, 8],
        oA = [P, N],
        iA = nA.concat(sA),
        QA = [j, z, $, Z, _],
        cA = [x, v],
        aA =
          ((gA.prototype.slice = function () {
            return g.apply(void 0, this.codePoints.slice(this.start, this.end));
          }),
          gA);
      function gA(A, e, t, r) {
        (this.codePoints = A),
          (this.required = "!" === e),
          (this.start = t),
          (this.end = r);
      }
      function wA(A, e) {
        var t = Q(A),
          r = (e = I(t, e))[0],
          B = e[1],
          n = e[2],
          s = t.length,
          o = 0,
          i = 0;
        return {
          next: function () {
            if (s <= i) return { done: !0, value: null };
            for (
              var A = tA;
              i < s &&
              (A = (function (A, e, t, r, B) {
                if (0 === t[r]) return tA;
                var n = r - 1;
                if (Array.isArray(B) && !0 === B[n]) return tA;
                var s = n - 1,
                  o = 1 + n,
                  i = e[n],
                  r = 0 <= s ? e[s] : 0,
                  B = e[o];
                if (2 === i && 3 === B) return tA;
                if (-1 !== nA.indexOf(i)) return "!";
                if (-1 !== nA.indexOf(B)) return tA;
                if (-1 !== sA.indexOf(B)) return tA;
                if (8 === E(n, e)) return "÷";
                if (11 === rA.get(A[n])) return tA;
                if ((i === Y || i === W) && 11 === rA.get(A[o])) return tA;
                if (7 === i || 7 === B) return tA;
                if (9 === i) return tA;
                if (-1 === [D, v, x].indexOf(i) && 9 === B) return tA;
                if (-1 !== [M, S, T, k, X].indexOf(B)) return tA;
                if (E(n, e) === V) return tA;
                if (p(23, V, n, e)) return tA;
                if (p([M, S], O, n, e)) return tA;
                if (p(12, 12, n, e)) return tA;
                if (i === D) return "÷";
                if (23 === i || 23 === B) return tA;
                if (16 === B || 16 === i) return "÷";
                if (-1 !== [v, x, O].indexOf(B) || 14 === i) return tA;
                if (36 === r && -1 !== cA.indexOf(i)) return tA;
                if (i === X && 36 === B) return tA;
                if (B === G) return tA;
                if (
                  (-1 !== BA.indexOf(B) && i === R) ||
                  (-1 !== BA.indexOf(i) && B === R)
                )
                  return tA;
                if (
                  (i === P && -1 !== [q, Y, W].indexOf(B)) ||
                  (-1 !== [q, Y, W].indexOf(i) && B === N)
                )
                  return tA;
                if (
                  (-1 !== BA.indexOf(i) && -1 !== oA.indexOf(B)) ||
                  (-1 !== oA.indexOf(i) && -1 !== BA.indexOf(B))
                )
                  return tA;
                if (
                  (-1 !== [P, N].indexOf(i) &&
                    (B === R ||
                      (-1 !== [V, x].indexOf(B) && e[1 + o] === R))) ||
                  (-1 !== [V, x].indexOf(i) && B === R) ||
                  (i === R && -1 !== [R, X, k].indexOf(B))
                )
                  return tA;
                if (-1 !== [R, X, k, M, S].indexOf(B))
                  for (var Q = n; 0 <= Q; ) {
                    if ((c = e[Q]) === R) return tA;
                    if (-1 === [X, k].indexOf(c)) break;
                    Q--;
                  }
                if (-1 !== [P, N].indexOf(B))
                  for (var c, Q = -1 !== [M, S].indexOf(i) ? s : n; 0 <= Q; ) {
                    if ((c = e[Q]) === R) return tA;
                    if (-1 === [X, k].indexOf(c)) break;
                    Q--;
                  }
                if (
                  (j === i && -1 !== [j, z, Z, _].indexOf(B)) ||
                  (-1 !== [z, Z].indexOf(i) && -1 !== [z, $].indexOf(B)) ||
                  (-1 !== [$, _].indexOf(i) && B === $)
                )
                  return tA;
                if (
                  (-1 !== QA.indexOf(i) && -1 !== [G, N].indexOf(B)) ||
                  (-1 !== QA.indexOf(B) && i === P)
                )
                  return tA;
                if (-1 !== BA.indexOf(i) && -1 !== BA.indexOf(B)) return tA;
                if (i === k && -1 !== BA.indexOf(B)) return tA;
                if (
                  (-1 !== BA.concat(R).indexOf(i) &&
                    B === V &&
                    -1 === eA.indexOf(A[o])) ||
                  (-1 !== BA.concat(R).indexOf(B) && i === S)
                )
                  return tA;
                if (41 === i && 41 === B) {
                  for (var a = t[n], g = 1; 0 < a && 41 === e[--a]; ) g++;
                  if (g % 2 != 0) return tA;
                }
                return i === Y && B === W ? tA : "÷";
              })(t, B, r, ++i, n)) === tA;

            );
            if (A === tA && i !== s) return { done: !0, value: null };
            var e = new aA(t, A, o, i);
            return (o = i), { value: e, done: !1 };
          },
        };
      }
      function UA(A) {
        return 48 <= A && A <= 57;
      }
      function lA(A) {
        return UA(A) || (65 <= A && A <= 70) || (97 <= A && A <= 102);
      }
      function CA(A) {
        return 10 === A || 9 === A || 32 === A;
      }
      function uA(A) {
        return (
          (97 <= (t = e = A) && t <= 122) ||
          (65 <= (e = e) && e <= 90) ||
          128 <= A ||
          95 === A
        );
        var e, t;
      }
      function FA(A) {
        return uA(A) || UA(A) || 45 === A;
      }
      function hA(A, e) {
        return 92 === A && 10 !== e;
      }
      function dA(A, e, t) {
        return 45 === A ? uA(e) || hA(e, t) : !!uA(A) || (92 === A && 10 !== e);
      }
      function fA(A, e, t) {
        return 43 === A || 45 === A
          ? !!UA(e) || (46 === e && UA(t))
          : UA(46 === A ? e : A);
      }
      var HA = { type: 2 },
        pA = { type: 3 },
        EA = { type: 4 },
        IA = { type: 13 },
        yA = { type: 8 },
        KA = { type: 21 },
        mA = { type: 9 },
        LA = { type: 10 },
        bA = { type: 11 },
        DA = { type: 12 },
        vA = { type: 14 },
        xA = { type: 23 },
        MA = { type: 1 },
        SA = { type: 25 },
        TA = { type: 24 },
        GA = { type: 26 },
        OA = { type: 27 },
        VA = { type: 28 },
        kA = { type: 29 },
        RA = { type: 31 },
        NA = { type: 32 },
        PA =
          ((XA.prototype.write = function (A) {
            this._value = this._value.concat(Q(A));
          }),
          (XA.prototype.read = function () {
            for (var A = [], e = this.consumeToken(); e !== NA; )
              A.push(e), (e = this.consumeToken());
            return A;
          }),
          (XA.prototype.consumeToken = function () {
            var A = this.consumeCodePoint();
            switch (A) {
              case 34:
                return this.consumeStringToken(34);
              case 35:
                var e = this.peekCodePoint(0),
                  t = this.peekCodePoint(1),
                  r = this.peekCodePoint(2);
                if (FA(e) || hA(t, r)) {
                  var B = dA(e, t, r) ? 2 : 1;
                  return { type: 5, value: this.consumeName(), flags: B };
                }
                break;
              case 36:
                if (61 === this.peekCodePoint(0))
                  return this.consumeCodePoint(), IA;
                break;
              case 39:
                return this.consumeStringToken(39);
              case 40:
                return HA;
              case 41:
                return pA;
              case 42:
                if (61 === this.peekCodePoint(0))
                  return this.consumeCodePoint(), vA;
                break;
              case 43:
                if (fA(A, this.peekCodePoint(0), this.peekCodePoint(1)))
                  return this.reconsumeCodePoint(A), this.consumeNumericToken();
                break;
              case 44:
                return EA;
              case 45:
                var r = A,
                  B = this.peekCodePoint(0),
                  n = this.peekCodePoint(1);
                if (fA(r, B, n))
                  return this.reconsumeCodePoint(A), this.consumeNumericToken();
                if (dA(r, B, n))
                  return (
                    this.reconsumeCodePoint(A), this.consumeIdentLikeToken()
                  );
                if (45 === B && 62 === n)
                  return this.consumeCodePoint(), this.consumeCodePoint(), TA;
                break;
              case 46:
                if (fA(A, this.peekCodePoint(0), this.peekCodePoint(1)))
                  return this.reconsumeCodePoint(A), this.consumeNumericToken();
                break;
              case 47:
                if (42 === this.peekCodePoint(0))
                  for (this.consumeCodePoint(); ; ) {
                    var s = this.consumeCodePoint();
                    if (42 === s && 47 === (s = this.consumeCodePoint()))
                      return this.consumeToken();
                    if (-1 === s) return this.consumeToken();
                  }
                break;
              case 58:
                return GA;
              case 59:
                return OA;
              case 60:
                if (
                  33 === this.peekCodePoint(0) &&
                  45 === this.peekCodePoint(1) &&
                  45 === this.peekCodePoint(2)
                )
                  return this.consumeCodePoint(), this.consumeCodePoint(), SA;
                break;
              case 64:
                var n = this.peekCodePoint(0),
                  o = this.peekCodePoint(1),
                  i = this.peekCodePoint(2);
                if (dA(n, o, i)) return { type: 7, value: this.consumeName() };
                break;
              case 91:
                return VA;
              case 92:
                if (hA(A, this.peekCodePoint(0)))
                  return (
                    this.reconsumeCodePoint(A), this.consumeIdentLikeToken()
                  );
                break;
              case 93:
                return kA;
              case 61:
                if (61 === this.peekCodePoint(0))
                  return this.consumeCodePoint(), yA;
                break;
              case 123:
                return bA;
              case 125:
                return DA;
              case 117:
              case 85:
                (o = this.peekCodePoint(0)), (i = this.peekCodePoint(1));
                return (
                  43 !== o ||
                    (!lA(i) && 63 !== i) ||
                    (this.consumeCodePoint(), this.consumeUnicodeRangeToken()),
                  this.reconsumeCodePoint(A),
                  this.consumeIdentLikeToken()
                );
              case 124:
                if (61 === this.peekCodePoint(0))
                  return this.consumeCodePoint(), mA;
                if (124 === this.peekCodePoint(0))
                  return this.consumeCodePoint(), KA;
                break;
              case 126:
                if (61 === this.peekCodePoint(0))
                  return this.consumeCodePoint(), LA;
                break;
              case -1:
                return NA;
            }
            return CA(A)
              ? (this.consumeWhiteSpace(), RA)
              : UA(A)
                ? (this.reconsumeCodePoint(A), this.consumeNumericToken())
                : uA(A)
                  ? (this.reconsumeCodePoint(A), this.consumeIdentLikeToken())
                  : { type: 6, value: g(A) };
          }),
          (XA.prototype.consumeCodePoint = function () {
            var A = this._value.shift();
            return void 0 === A ? -1 : A;
          }),
          (XA.prototype.reconsumeCodePoint = function (A) {
            this._value.unshift(A);
          }),
          (XA.prototype.peekCodePoint = function (A) {
            return A >= this._value.length ? -1 : this._value[A];
          }),
          (XA.prototype.consumeUnicodeRangeToken = function () {
            for (
              var A = [], e = this.consumeCodePoint();
              lA(e) && A.length < 6;

            )
              A.push(e), (e = this.consumeCodePoint());
            for (var t = !1; 63 === e && A.length < 6; )
              A.push(e), (e = this.consumeCodePoint()), (t = !0);
            if (t)
              return {
                type: 30,
                start: parseInt(
                  g.apply(
                    void 0,
                    A.map(function (A) {
                      return 63 === A ? 48 : A;
                    }),
                  ),
                  16,
                ),
                end: parseInt(
                  g.apply(
                    void 0,
                    A.map(function (A) {
                      return 63 === A ? 70 : A;
                    }),
                  ),
                  16,
                ),
              };
            var r = parseInt(g.apply(void 0, A), 16);
            if (45 === this.peekCodePoint(0) && lA(this.peekCodePoint(1))) {
              this.consumeCodePoint();
              for (
                var e = this.consumeCodePoint(), B = [];
                lA(e) && B.length < 6;

              )
                B.push(e), (e = this.consumeCodePoint());
              return {
                type: 30,
                start: r,
                end: parseInt(g.apply(void 0, B), 16),
              };
            }
            return { type: 30, start: r, end: r };
          }),
          (XA.prototype.consumeIdentLikeToken = function () {
            var A = this.consumeName();
            return "url" === A.toLowerCase() && 40 === this.peekCodePoint(0)
              ? (this.consumeCodePoint(), this.consumeUrlToken())
              : 40 === this.peekCodePoint(0)
                ? (this.consumeCodePoint(), { type: 19, value: A })
                : { type: 20, value: A };
          }),
          (XA.prototype.consumeUrlToken = function () {
            var A = [];
            if ((this.consumeWhiteSpace(), -1 === this.peekCodePoint(0)))
              return { type: 22, value: "" };
            var e,
              t = this.peekCodePoint(0);
            if (39 === t || 34 === t) {
              t = this.consumeStringToken(this.consumeCodePoint());
              return 0 === t.type &&
                (this.consumeWhiteSpace(),
                -1 === this.peekCodePoint(0) || 41 === this.peekCodePoint(0))
                ? (this.consumeCodePoint(), { type: 22, value: t.value })
                : (this.consumeBadUrlRemnants(), xA);
            }
            for (;;) {
              var r = this.consumeCodePoint();
              if (-1 === r || 41 === r)
                return { type: 22, value: g.apply(void 0, A) };
              if (CA(r))
                return (
                  this.consumeWhiteSpace(),
                  -1 === this.peekCodePoint(0) || 41 === this.peekCodePoint(0)
                    ? (this.consumeCodePoint(),
                      { type: 22, value: g.apply(void 0, A) })
                    : (this.consumeBadUrlRemnants(), xA)
                );
              if (
                34 === r ||
                39 === r ||
                40 === r ||
                (0 <= (e = r) && e <= 8) ||
                11 === e ||
                (14 <= e && e <= 31) ||
                127 === e
              )
                return this.consumeBadUrlRemnants(), xA;
              if (92 === r) {
                if (!hA(r, this.peekCodePoint(0)))
                  return this.consumeBadUrlRemnants(), xA;
                A.push(this.consumeEscapedCodePoint());
              } else A.push(r);
            }
          }),
          (XA.prototype.consumeWhiteSpace = function () {
            for (; CA(this.peekCodePoint(0)); ) this.consumeCodePoint();
          }),
          (XA.prototype.consumeBadUrlRemnants = function () {
            for (;;) {
              var A = this.consumeCodePoint();
              if (41 === A || -1 === A) return;
              hA(A, this.peekCodePoint(0)) && this.consumeEscapedCodePoint();
            }
          }),
          (XA.prototype.consumeStringSlice = function (A) {
            for (var e = ""; 0 < A; ) {
              var t = Math.min(5e4, A);
              (e += g.apply(void 0, this._value.splice(0, t))), (A -= t);
            }
            return this._value.shift(), e;
          }),
          (XA.prototype.consumeStringToken = function (A) {
            for (var e = "", t = 0; ; ) {
              var r,
                B = this._value[t];
              if (-1 === B || void 0 === B || B === A)
                return { type: 0, value: (e += this.consumeStringSlice(t)) };
              if (10 === B) return this._value.splice(0, t), MA;
              92 !== B ||
                (-1 !== (r = this._value[t + 1]) &&
                  void 0 !== r &&
                  (10 === r
                    ? ((e += this.consumeStringSlice(t)),
                      (t = -1),
                      this._value.shift())
                    : hA(B, r) &&
                      ((e += this.consumeStringSlice(t)),
                      (e += g(this.consumeEscapedCodePoint())),
                      (t = -1)))),
                t++;
            }
          }),
          (XA.prototype.consumeNumber = function () {
            var A = [],
              e = 4;
            for (
              (43 !== (t = this.peekCodePoint(0)) && 45 !== t) ||
              A.push(this.consumeCodePoint());
              UA(this.peekCodePoint(0));

            )
              A.push(this.consumeCodePoint());
            var t = this.peekCodePoint(0),
              r = this.peekCodePoint(1);
            if (46 === t && UA(r))
              for (
                A.push(this.consumeCodePoint(), this.consumeCodePoint()), e = 8;
                UA(this.peekCodePoint(0));

              )
                A.push(this.consumeCodePoint());
            t = this.peekCodePoint(0);
            var r = this.peekCodePoint(1),
              B = this.peekCodePoint(2);
            if (
              (69 === t || 101 === t) &&
              (((43 === r || 45 === r) && UA(B)) || UA(r))
            )
              for (
                A.push(this.consumeCodePoint(), this.consumeCodePoint()), e = 8;
                UA(this.peekCodePoint(0));

              )
                A.push(this.consumeCodePoint());
            return [
              (function (A) {
                var e = 0,
                  t = 1;
                (43 !== A[e] && 45 !== A[e]) || (45 === A[e] && (t = -1), e++);
                for (var r = []; UA(A[e]); ) r.push(A[e++]);
                var B = r.length ? parseInt(g.apply(void 0, r), 10) : 0;
                46 === A[e] && e++;
                for (var n = []; UA(A[e]); ) n.push(A[e++]);
                var s = n.length,
                  o = s ? parseInt(g.apply(void 0, n), 10) : 0;
                (69 !== A[e] && 101 !== A[e]) || e++;
                var i = 1;
                (43 !== A[e] && 45 !== A[e]) || (45 === A[e] && (i = -1), e++);
                for (var Q = []; UA(A[e]); ) Q.push(A[e++]);
                var c = Q.length ? parseInt(g.apply(void 0, Q), 10) : 0;
                return t * (B + o * Math.pow(10, -s)) * Math.pow(10, i * c);
              })(A),
              e,
            ];
          }),
          (XA.prototype.consumeNumericToken = function () {
            var A = this.consumeNumber(),
              e = A[0],
              t = A[1],
              r = this.peekCodePoint(0),
              B = this.peekCodePoint(1),
              A = this.peekCodePoint(2);
            return dA(r, B, A)
              ? { type: 15, number: e, flags: t, unit: this.consumeName() }
              : 37 === r
                ? (this.consumeCodePoint(), { type: 16, number: e, flags: t })
                : { type: 17, number: e, flags: t };
          }),
          (XA.prototype.consumeEscapedCodePoint = function () {
            var A,
              e = this.consumeCodePoint();
            if (lA(e)) {
              for (var t = g(e); lA(this.peekCodePoint(0)) && t.length < 6; )
                t += g(this.consumeCodePoint());
              CA(this.peekCodePoint(0)) && this.consumeCodePoint();
              var r = parseInt(t, 16);
              return 0 === r || (55296 <= (A = r) && A <= 57343) || 1114111 < r
                ? 65533
                : r;
            }
            return -1 === e ? 65533 : e;
          }),
          (XA.prototype.consumeName = function () {
            for (var A = ""; ; ) {
              var e = this.consumeCodePoint();
              if (FA(e)) A += g(e);
              else {
                if (!hA(e, this.peekCodePoint(0)))
                  return this.reconsumeCodePoint(e), A;
                A += g(this.consumeEscapedCodePoint());
              }
            }
          }),
          XA);
      function XA() {
        this._value = [];
      }
      var JA =
        ((YA.create = function (A) {
          var e = new PA();
          return e.write(A), new YA(e.read());
        }),
        (YA.parseValue = function (A) {
          return YA.create(A).parseComponentValue();
        }),
        (YA.parseValues = function (A) {
          return YA.create(A).parseComponentValues();
        }),
        (YA.prototype.parseComponentValue = function () {
          for (var A = this.consumeToken(); 31 === A.type; )
            A = this.consumeToken();
          if (32 === A.type)
            throw new SyntaxError(
              "Error parsing CSS component value, unexpected EOF",
            );
          this.reconsumeToken(A);
          for (
            var e = this.consumeComponentValue();
            31 === (A = this.consumeToken()).type;

          );
          if (32 === A.type) return e;
          throw new SyntaxError(
            "Error parsing CSS component value, multiple values found when expecting only one",
          );
        }),
        (YA.prototype.parseComponentValues = function () {
          for (var A = []; ; ) {
            var e = this.consumeComponentValue();
            if (32 === e.type) return A;
            A.push(e), A.push();
          }
        }),
        (YA.prototype.consumeComponentValue = function () {
          var A = this.consumeToken();
          switch (A.type) {
            case 11:
            case 28:
            case 2:
              return this.consumeSimpleBlock(A.type);
            case 19:
              return this.consumeFunction(A);
          }
          return A;
        }),
        (YA.prototype.consumeSimpleBlock = function (A) {
          for (var e = { type: A, values: [] }, t = this.consumeToken(); ; ) {
            if (32 === t.type || ce(t, A)) return e;
            this.reconsumeToken(t),
              e.values.push(this.consumeComponentValue()),
              (t = this.consumeToken());
          }
        }),
        (YA.prototype.consumeFunction = function (A) {
          for (var e = { name: A.value, values: [], type: 18 }; ; ) {
            var t = this.consumeToken();
            if (32 === t.type || 3 === t.type) return e;
            this.reconsumeToken(t), e.values.push(this.consumeComponentValue());
          }
        }),
        (YA.prototype.consumeToken = function () {
          var A = this._tokens.shift();
          return void 0 === A ? NA : A;
        }),
        (YA.prototype.reconsumeToken = function (A) {
          this._tokens.unshift(A);
        }),
        YA);
      function YA(A) {
        this._tokens = A;
      }
      function WA(A) {
        return 15 === A.type;
      }
      function ZA(A) {
        return 17 === A.type;
      }
      function _A(A) {
        return 20 === A.type;
      }
      function qA(A) {
        return 0 === A.type;
      }
      function jA(A, e) {
        return _A(A) && A.value === e;
      }
      function zA(A) {
        return 31 !== A.type;
      }
      function $A(A) {
        return 31 !== A.type && 4 !== A.type;
      }
      function Ae(A) {
        var e = [],
          t = [];
        return (
          A.forEach(function (A) {
            if (4 === A.type) {
              if (0 === t.length)
                throw new Error(
                  "Error parsing function args, zero tokens for arg",
                );
              return e.push(t), void (t = []);
            }
            31 !== A.type && t.push(A);
          }),
          t.length && e.push(t),
          e
        );
      }
      function ee(A) {
        return 17 === A.type || 15 === A.type;
      }
      function te(A) {
        return 16 === A.type || ee(A);
      }
      function re(A) {
        return 1 < A.length ? [A[0], A[1]] : [A[0]];
      }
      function Be(A, e, t) {
        var r = A[0],
          A = A[1];
        return [Ue(r, e), Ue(void 0 !== A ? A : r, t)];
      }
      function ne(A) {
        return (
          15 === A.type &&
          ("deg" === A.unit ||
            "grad" === A.unit ||
            "rad" === A.unit ||
            "turn" === A.unit)
        );
      }
      function se(A) {
        switch (
          A.filter(_A)
            .map(function (A) {
              return A.value;
            })
            .join(" ")
        ) {
          case "to bottom right":
          case "to right bottom":
          case "left top":
          case "top left":
            return [ae, ae];
          case "to top":
          case "bottom":
            return Ce(0);
          case "to bottom left":
          case "to left bottom":
          case "right top":
          case "top right":
            return [ae, we];
          case "to right":
          case "left":
            return Ce(90);
          case "to top left":
          case "to left top":
          case "right bottom":
          case "bottom right":
            return [we, we];
          case "to bottom":
          case "top":
            return Ce(180);
          case "to top right":
          case "to right top":
          case "left bottom":
          case "bottom left":
            return [we, ae];
          case "to left":
          case "right":
            return Ce(270);
        }
        return 0;
      }
      function oe(A) {
        return 0 == (255 & A);
      }
      function ie(A) {
        var e = 255 & A,
          t = 255 & (A >> 8),
          r = 255 & (A >> 16),
          A = 255 & (A >> 24);
        return e < 255
          ? "rgba(" + A + "," + r + "," + t + "," + e / 255 + ")"
          : "rgb(" + A + "," + r + "," + t + ")";
      }
      function Qe(A, e) {
        if (17 === A.type) return A.number;
        if (16 !== A.type) return 0;
        var t = 3 === e ? 1 : 255;
        return 3 === e
          ? (A.number / 100) * t
          : Math.round((A.number / 100) * t);
      }
      var ce = function (A, e) {
          return (
            (11 === e && 12 === A.type) ||
            (28 === e && 29 === A.type) ||
            (2 === e && 3 === A.type)
          );
        },
        ae = { type: 17, number: 0, flags: 4 },
        ge = { type: 16, number: 50, flags: 4 },
        we = { type: 16, number: 100, flags: 4 },
        Ue = function (A, e) {
          if (16 === A.type) return (A.number / 100) * e;
          if (WA(A))
            switch (A.unit) {
              case "rem":
              case "em":
                return 16 * A.number;
              default:
                return A.number;
            }
          return A.number;
        },
        le = function (A, e) {
          if (15 === e.type)
            switch (e.unit) {
              case "deg":
                return (Math.PI * e.number) / 180;
              case "grad":
                return (Math.PI / 200) * e.number;
              case "rad":
                return e.number;
              case "turn":
                return 2 * Math.PI * e.number;
            }
          throw new Error("Unsupported angle type");
        },
        Ce = function (A) {
          return (Math.PI * A) / 180;
        },
        ue = function (A, e) {
          if (18 === e.type) {
            var t = me[e.name];
            if (void 0 === t)
              throw new Error(
                'Attempting to parse an unsupported color function "' +
                  e.name +
                  '"',
              );
            return t(A, e.values);
          }
          if (5 === e.type) {
            if (3 === e.value.length) {
              var r = e.value.substring(0, 1),
                B = e.value.substring(1, 2),
                n = e.value.substring(2, 3);
              return Fe(
                parseInt(r + r, 16),
                parseInt(B + B, 16),
                parseInt(n + n, 16),
                1,
              );
            }
            if (4 === e.value.length) {
              var r = e.value.substring(0, 1),
                B = e.value.substring(1, 2),
                n = e.value.substring(2, 3),
                s = e.value.substring(3, 4);
              return Fe(
                parseInt(r + r, 16),
                parseInt(B + B, 16),
                parseInt(n + n, 16),
                parseInt(s + s, 16) / 255,
              );
            }
            if (6 === e.value.length) {
              (r = e.value.substring(0, 2)),
                (B = e.value.substring(2, 4)),
                (n = e.value.substring(4, 6));
              return Fe(parseInt(r, 16), parseInt(B, 16), parseInt(n, 16), 1);
            }
            if (8 === e.value.length) {
              (r = e.value.substring(0, 2)),
                (B = e.value.substring(2, 4)),
                (n = e.value.substring(4, 6)),
                (s = e.value.substring(6, 8));
              return Fe(
                parseInt(r, 16),
                parseInt(B, 16),
                parseInt(n, 16),
                parseInt(s, 16) / 255,
              );
            }
          }
          if (20 === e.type) {
            e = Le[e.value.toUpperCase()];
            if (void 0 !== e) return e;
          }
          return Le.TRANSPARENT;
        },
        Fe = function (A, e, t, r) {
          return (
            ((A << 24) | (e << 16) | (t << 8) | (Math.round(255 * r) << 0)) >>>
            0
          );
        },
        he = function (A, e) {
          e = e.filter($A);
          if (3 === e.length) {
            var t = e.map(Qe),
              r = t[0],
              B = t[1],
              t = t[2];
            return Fe(r, B, t, 1);
          }
          if (4 !== e.length) return 0;
          (e = e.map(Qe)), (r = e[0]), (B = e[1]), (t = e[2]), (e = e[3]);
          return Fe(r, B, t, e);
        };
      function de(A, e, t) {
        return (
          t < 0 && (t += 1),
          1 <= t && --t,
          t < 1 / 6
            ? (e - A) * t * 6 + A
            : t < 0.5
              ? e
              : t < 2 / 3
                ? 6 * (e - A) * (2 / 3 - t) + A
                : A
        );
      }
      function fe(A, e) {
        return ue(A, JA.create(e).parseComponentValue());
      }
      function He(A, e) {
        return (
          (A = ue(A, e[0])),
          (e = e[1]) && te(e) ? { color: A, stop: e } : { color: A, stop: null }
        );
      }
      function pe(A, t) {
        var e = A[0],
          r = A[A.length - 1];
        null === e.stop && (e.stop = ae), null === r.stop && (r.stop = we);
        for (var B = [], n = 0, s = 0; s < A.length; s++) {
          var o = A[s].stop;
          null !== o
            ? (n < (o = Ue(o, t)) ? B.push(o) : B.push(n), (n = o))
            : B.push(null);
        }
        for (var i = null, s = 0; s < B.length; s++) {
          var Q = B[s];
          if (null === Q) null === i && (i = s);
          else if (null !== i) {
            for (
              var c = s - i, a = (Q - B[i - 1]) / (1 + c), g = 1;
              g <= c;
              g++
            )
              B[i + g - 1] = a * g;
            i = null;
          }
        }
        return A.map(function (A, e) {
          return { color: A.color, stop: Math.max(Math.min(1, B[e] / t), 0) };
        });
      }
      function Ee(A, e, t) {
        var r =
            "number" == typeof A
              ? A
              : ((s = e / 2),
                (r = (n = t) / 2),
                (s = Ue((B = A)[0], e) - s),
                (n = r - Ue(B[1], n)),
                (Math.atan2(n, s) + 2 * Math.PI) % (2 * Math.PI)),
          B = Math.abs(e * Math.sin(r)) + Math.abs(t * Math.cos(r)),
          n = e / 2,
          s = t / 2,
          e = B / 2,
          t = Math.sin(r - Math.PI / 2) * e,
          e = Math.cos(r - Math.PI / 2) * e;
        return [B, n - e, n + e, s - t, s + t];
      }
      function Ie(A, e) {
        return Math.sqrt(A * A + e * e);
      }
      function ye(A, e, B, n, s) {
        return [
          [0, 0],
          [0, e],
          [A, 0],
          [A, e],
        ].reduce(
          function (A, e) {
            var t = e[0],
              r = e[1],
              r = Ie(B - t, n - r);
            return (s ? r < A.optimumDistance : r > A.optimumDistance)
              ? { optimumCorner: e, optimumDistance: r }
              : A;
          },
          { optimumDistance: s ? 1 / 0 : -1 / 0, optimumCorner: null },
        ).optimumCorner;
      }
      var Ke = function (A, e) {
          var t = e.filter($A),
            r = t[0],
            B = t[1],
            n = t[2],
            e = t[3],
            t = (17 === r.type ? Ce(r.number) : le(A, r)) / (2 * Math.PI),
            A = te(B) ? B.number / 100 : 0,
            r = te(n) ? n.number / 100 : 0,
            B = void 0 !== e && te(e) ? Ue(e, 1) : 1;
          if (0 == A) return Fe(255 * r, 255 * r, 255 * r, 1);
          (n = r <= 0.5 ? r * (1 + A) : r + A - r * A),
            (e = 2 * r - n),
            (A = de(e, n, t + 1 / 3)),
            (r = de(e, n, t)),
            (t = de(e, n, t - 1 / 3));
          return Fe(255 * A, 255 * r, 255 * t, B);
        },
        me = { hsl: Ke, hsla: Ke, rgb: he, rgba: he },
        Le = {
          ALICEBLUE: 4042850303,
          ANTIQUEWHITE: 4209760255,
          AQUA: 16777215,
          AQUAMARINE: 2147472639,
          AZURE: 4043309055,
          BEIGE: 4126530815,
          BISQUE: 4293182719,
          BLACK: 255,
          BLANCHEDALMOND: 4293643775,
          BLUE: 65535,
          BLUEVIOLET: 2318131967,
          BROWN: 2771004159,
          BURLYWOOD: 3736635391,
          CADETBLUE: 1604231423,
          CHARTREUSE: 2147418367,
          CHOCOLATE: 3530104575,
          CORAL: 4286533887,
          CORNFLOWERBLUE: 1687547391,
          CORNSILK: 4294499583,
          CRIMSON: 3692313855,
          CYAN: 16777215,
          DARKBLUE: 35839,
          DARKCYAN: 9145343,
          DARKGOLDENROD: 3095837695,
          DARKGRAY: 2846468607,
          DARKGREEN: 6553855,
          DARKGREY: 2846468607,
          DARKKHAKI: 3182914559,
          DARKMAGENTA: 2332068863,
          DARKOLIVEGREEN: 1433087999,
          DARKORANGE: 4287365375,
          DARKORCHID: 2570243327,
          DARKRED: 2332033279,
          DARKSALMON: 3918953215,
          DARKSEAGREEN: 2411499519,
          DARKSLATEBLUE: 1211993087,
          DARKSLATEGRAY: 793726975,
          DARKSLATEGREY: 793726975,
          DARKTURQUOISE: 13554175,
          DARKVIOLET: 2483082239,
          DEEPPINK: 4279538687,
          DEEPSKYBLUE: 12582911,
          DIMGRAY: 1768516095,
          DIMGREY: 1768516095,
          DODGERBLUE: 512819199,
          FIREBRICK: 2988581631,
          FLORALWHITE: 4294635775,
          FORESTGREEN: 579543807,
          FUCHSIA: 4278255615,
          GAINSBORO: 3705462015,
          GHOSTWHITE: 4177068031,
          GOLD: 4292280575,
          GOLDENROD: 3668254975,
          GRAY: 2155905279,
          GREEN: 8388863,
          GREENYELLOW: 2919182335,
          GREY: 2155905279,
          HONEYDEW: 4043305215,
          HOTPINK: 4285117695,
          INDIANRED: 3445382399,
          INDIGO: 1258324735,
          IVORY: 4294963455,
          KHAKI: 4041641215,
          LAVENDER: 3873897215,
          LAVENDERBLUSH: 4293981695,
          LAWNGREEN: 2096890111,
          LEMONCHIFFON: 4294626815,
          LIGHTBLUE: 2916673279,
          LIGHTCORAL: 4034953471,
          LIGHTCYAN: 3774873599,
          LIGHTGOLDENRODYELLOW: 4210742015,
          LIGHTGRAY: 3553874943,
          LIGHTGREEN: 2431553791,
          LIGHTGREY: 3553874943,
          LIGHTPINK: 4290167295,
          LIGHTSALMON: 4288707327,
          LIGHTSEAGREEN: 548580095,
          LIGHTSKYBLUE: 2278488831,
          LIGHTSLATEGRAY: 2005441023,
          LIGHTSLATEGREY: 2005441023,
          LIGHTSTEELBLUE: 2965692159,
          LIGHTYELLOW: 4294959359,
          LIME: 16711935,
          LIMEGREEN: 852308735,
          LINEN: 4210091775,
          MAGENTA: 4278255615,
          MAROON: 2147483903,
          MEDIUMAQUAMARINE: 1724754687,
          MEDIUMBLUE: 52735,
          MEDIUMORCHID: 3126187007,
          MEDIUMPURPLE: 2473647103,
          MEDIUMSEAGREEN: 1018393087,
          MEDIUMSLATEBLUE: 2070474495,
          MEDIUMSPRINGGREEN: 16423679,
          MEDIUMTURQUOISE: 1221709055,
          MEDIUMVIOLETRED: 3340076543,
          MIDNIGHTBLUE: 421097727,
          MINTCREAM: 4127193855,
          MISTYROSE: 4293190143,
          MOCCASIN: 4293178879,
          NAVAJOWHITE: 4292783615,
          NAVY: 33023,
          OLDLACE: 4260751103,
          OLIVE: 2155872511,
          OLIVEDRAB: 1804477439,
          ORANGE: 4289003775,
          ORANGERED: 4282712319,
          ORCHID: 3664828159,
          PALEGOLDENROD: 4008225535,
          PALEGREEN: 2566625535,
          PALETURQUOISE: 2951671551,
          PALEVIOLETRED: 3681588223,
          PAPAYAWHIP: 4293907967,
          PEACHPUFF: 4292524543,
          PERU: 3448061951,
          PINK: 4290825215,
          PLUM: 3718307327,
          POWDERBLUE: 2967529215,
          PURPLE: 2147516671,
          REBECCAPURPLE: 1714657791,
          RED: 4278190335,
          ROSYBROWN: 3163525119,
          ROYALBLUE: 1097458175,
          SADDLEBROWN: 2336560127,
          SALMON: 4202722047,
          SANDYBROWN: 4104413439,
          SEAGREEN: 780883967,
          SEASHELL: 4294307583,
          SIENNA: 2689740287,
          SILVER: 3233857791,
          SKYBLUE: 2278484991,
          SLATEBLUE: 1784335871,
          SLATEGRAY: 1887473919,
          SLATEGREY: 1887473919,
          SNOW: 4294638335,
          SPRINGGREEN: 16744447,
          STEELBLUE: 1182971135,
          TAN: 3535047935,
          TEAL: 8421631,
          THISTLE: 3636451583,
          TOMATO: 4284696575,
          TRANSPARENT: 0,
          TURQUOISE: 1088475391,
          VIOLET: 4001558271,
          WHEAT: 4125012991,
          WHITE: 4294967295,
          WHITESMOKE: 4126537215,
          YELLOW: 4294902015,
          YELLOWGREEN: 2597139199,
        },
        be = {
          name: "background-clip",
          initialValue: "border-box",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            return e.map(function (A) {
              if (_A(A))
                switch (A.value) {
                  case "padding-box":
                    return 1;
                  case "content-box":
                    return 2;
                }
              return 0;
            });
          },
        },
        De = {
          name: "background-color",
          initialValue: "transparent",
          prefix: !1,
          type: 3,
          format: "color",
        },
        Ke = function (t, A) {
          var r = Ce(180),
            B = [];
          return (
            Ae(A).forEach(function (A, e) {
              if (0 === e) {
                e = A[0];
                if (
                  20 === e.type &&
                  -1 !== ["top", "left", "right", "bottom"].indexOf(e.value)
                )
                  return void (r = se(A));
                if (ne(e)) return void (r = (le(t, e) + Ce(270)) % Ce(360));
              }
              A = He(t, A);
              B.push(A);
            }),
            { angle: r, stops: B, type: 1 }
          );
        },
        ve = "closest-side",
        xe = "farthest-side",
        Me = "closest-corner",
        Se = "farthest-corner",
        Te = "ellipse",
        Ge = "contain",
        he = function (r, A) {
          var B = 0,
            n = 3,
            s = [],
            o = [];
          return (
            Ae(A).forEach(function (A, e) {
              var t = !0;
              0 === e
                ? (t = A.reduce(function (A, e) {
                    if (_A(e))
                      switch (e.value) {
                        case "center":
                          return o.push(ge), !1;
                        case "top":
                        case "left":
                          return o.push(ae), !1;
                        case "right":
                        case "bottom":
                          return o.push(we), !1;
                      }
                    else if (te(e) || ee(e)) return o.push(e), !1;
                    return A;
                  }, t))
                : 1 === e &&
                  (t = A.reduce(function (A, e) {
                    if (_A(e))
                      switch (e.value) {
                        case "circle":
                          return (B = 0), !1;
                        case Te:
                          return !(B = 1);
                        case Ge:
                        case ve:
                          return (n = 0), !1;
                        case xe:
                          return !(n = 1);
                        case Me:
                          return !(n = 2);
                        case "cover":
                        case Se:
                          return !(n = 3);
                      }
                    else if (ee(e) || te(e))
                      return (n = !Array.isArray(n) ? [] : n).push(e), !1;
                    return A;
                  }, t)),
                t && ((A = He(r, A)), s.push(A));
            }),
            { size: n, shape: B, stops: s, position: o, type: 2 }
          );
        },
        Oe = function (A, e) {
          if (22 === e.type) {
            var t = { url: e.value, type: 0 };
            return A.cache.addImage(e.value), t;
          }
          if (18 !== e.type)
            throw new Error("Unsupported image type " + e.type);
          t = ke[e.name];
          if (void 0 === t)
            throw new Error(
              'Attempting to parse an unsupported image function "' +
                e.name +
                '"',
            );
          return t(A, e.values);
        };
      var Ve,
        ke = {
          "linear-gradient": function (t, A) {
            var r = Ce(180),
              B = [];
            return (
              Ae(A).forEach(function (A, e) {
                if (0 === e) {
                  e = A[0];
                  if (20 === e.type && "to" === e.value)
                    return void (r = se(A));
                  if (ne(e)) return void (r = le(t, e));
                }
                A = He(t, A);
                B.push(A);
              }),
              { angle: r, stops: B, type: 1 }
            );
          },
          "-moz-linear-gradient": Ke,
          "-ms-linear-gradient": Ke,
          "-o-linear-gradient": Ke,
          "-webkit-linear-gradient": Ke,
          "radial-gradient": function (B, A) {
            var n = 0,
              s = 3,
              o = [],
              i = [];
            return (
              Ae(A).forEach(function (A, e) {
                var t,
                  r = !0;
                0 === e &&
                  ((t = !1),
                  (r = A.reduce(function (A, e) {
                    if (t)
                      if (_A(e))
                        switch (e.value) {
                          case "center":
                            return i.push(ge), A;
                          case "top":
                          case "left":
                            return i.push(ae), A;
                          case "right":
                          case "bottom":
                            return i.push(we), A;
                        }
                      else (te(e) || ee(e)) && i.push(e);
                    else if (_A(e))
                      switch (e.value) {
                        case "circle":
                          return (n = 0), !1;
                        case Te:
                          return !(n = 1);
                        case "at":
                          return !(t = !0);
                        case ve:
                          return (s = 0), !1;
                        case "cover":
                        case xe:
                          return !(s = 1);
                        case Ge:
                        case Me:
                          return !(s = 2);
                        case Se:
                          return !(s = 3);
                      }
                    else if (ee(e) || te(e))
                      return (s = !Array.isArray(s) ? [] : s).push(e), !1;
                    return A;
                  }, r))),
                  r && ((A = He(B, A)), o.push(A));
              }),
              { size: s, shape: n, stops: o, position: i, type: 2 }
            );
          },
          "-moz-radial-gradient": he,
          "-ms-radial-gradient": he,
          "-o-radial-gradient": he,
          "-webkit-radial-gradient": he,
          "-webkit-gradient": function (r, A) {
            var e = Ce(180),
              B = [],
              n = 1;
            return (
              Ae(A).forEach(function (A, e) {
                var t,
                  A = A[0];
                if (0 === e) {
                  if (_A(A) && "linear" === A.value) return void (n = 1);
                  if (_A(A) && "radial" === A.value) return void (n = 2);
                }
                18 === A.type &&
                  ("from" === A.name
                    ? ((t = ue(r, A.values[0])), B.push({ stop: ae, color: t }))
                    : "to" === A.name
                      ? ((t = ue(r, A.values[0])),
                        B.push({ stop: we, color: t }))
                      : "color-stop" !== A.name ||
                        (2 === (A = A.values.filter($A)).length &&
                          ((t = ue(r, A[1])),
                          (A = A[0]),
                          ZA(A) &&
                            B.push({
                              stop: {
                                type: 16,
                                number: 100 * A.number,
                                flags: A.flags,
                              },
                              color: t,
                            }))));
              }),
              1 === n
                ? { angle: (e + Ce(180)) % Ce(360), stops: B, type: n }
                : { size: 3, shape: 0, stops: B, position: [], type: n }
            );
          },
        },
        Re = {
          name: "background-image",
          initialValue: "none",
          type: 1,
          prefix: !1,
          parse: function (e, A) {
            if (0 === A.length) return [];
            var t = A[0];
            return 20 === t.type && "none" === t.value
              ? []
              : A.filter(function (A) {
                  return (
                    $A(A) &&
                    !(
                      (20 === (A = A).type && "none" === A.value) ||
                      (18 === A.type && !ke[A.name])
                    )
                  );
                }).map(function (A) {
                  return Oe(e, A);
                });
          },
        },
        Ne = {
          name: "background-origin",
          initialValue: "border-box",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            return e.map(function (A) {
              if (_A(A))
                switch (A.value) {
                  case "padding-box":
                    return 1;
                  case "content-box":
                    return 2;
                }
              return 0;
            });
          },
        },
        Pe = {
          name: "background-position",
          initialValue: "0% 0%",
          type: 1,
          prefix: !1,
          parse: function (A, e) {
            return Ae(e)
              .map(function (A) {
                return A.filter(te);
              })
              .map(re);
          },
        },
        Xe = {
          name: "background-repeat",
          initialValue: "repeat",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            return Ae(e)
              .map(function (A) {
                return A.filter(_A)
                  .map(function (A) {
                    return A.value;
                  })
                  .join(" ");
              })
              .map(Je);
          },
        },
        Je = function (A) {
          switch (A) {
            case "no-repeat":
              return 1;
            case "repeat-x":
            case "repeat no-repeat":
              return 2;
            case "repeat-y":
            case "no-repeat repeat":
              return 3;
            default:
              return 0;
          }
        };
      ((he = Ve = Ve || {}).AUTO = "auto"), (he.CONTAIN = "contain");
      function Ye(A, e) {
        return _A(A) && "normal" === A.value
          ? 1.2 * e
          : 17 === A.type
            ? e * A.number
            : te(A)
              ? Ue(A, e)
              : e;
      }
      var We,
        Ze,
        _e = {
          name: "background-size",
          initialValue: "0",
          prefix: !(he.COVER = "cover"),
          type: 1,
          parse: function (A, e) {
            return Ae(e).map(function (A) {
              return A.filter(qe);
            });
          },
        },
        qe = function (A) {
          return _A(A) || te(A);
        },
        he = function (A) {
          return {
            name: "border-" + A + "-color",
            initialValue: "transparent",
            prefix: !1,
            type: 3,
            format: "color",
          };
        },
        je = he("top"),
        ze = he("right"),
        $e = he("bottom"),
        At = he("left"),
        he = function (A) {
          return {
            name: "border-radius-" + A,
            initialValue: "0 0",
            prefix: !1,
            type: 1,
            parse: function (A, e) {
              return re(e.filter(te));
            },
          };
        },
        et = he("top-left"),
        tt = he("top-right"),
        rt = he("bottom-right"),
        Bt = he("bottom-left"),
        he = function (A) {
          return {
            name: "border-" + A + "-style",
            initialValue: "solid",
            prefix: !1,
            type: 2,
            parse: function (A, e) {
              switch (e) {
                case "none":
                  return 0;
                case "dashed":
                  return 2;
                case "dotted":
                  return 3;
                case "double":
                  return 4;
              }
              return 1;
            },
          };
        },
        nt = he("top"),
        st = he("right"),
        ot = he("bottom"),
        it = he("left"),
        he = function (A) {
          return {
            name: "border-" + A + "-width",
            initialValue: "0",
            type: 0,
            prefix: !1,
            parse: function (A, e) {
              return WA(e) ? e.number : 0;
            },
          };
        },
        Qt = he("top"),
        ct = he("right"),
        at = he("bottom"),
        gt = he("left"),
        wt = {
          name: "color",
          initialValue: "transparent",
          prefix: !1,
          type: 3,
          format: "color",
        },
        Ut = {
          name: "direction",
          initialValue: "ltr",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            return "rtl" !== e ? 0 : 1;
          },
        },
        lt = {
          name: "display",
          initialValue: "inline-block",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            return e.filter(_A).reduce(function (A, e) {
              return A | Ct(e.value);
            }, 0);
          },
        },
        Ct = function (A) {
          switch (A) {
            case "block":
            case "-webkit-box":
              return 2;
            case "inline":
              return 4;
            case "run-in":
              return 8;
            case "flow":
              return 16;
            case "flow-root":
              return 32;
            case "table":
              return 64;
            case "flex":
            case "-webkit-flex":
              return 128;
            case "grid":
            case "-ms-grid":
              return 256;
            case "ruby":
              return 512;
            case "subgrid":
              return 1024;
            case "list-item":
              return 2048;
            case "table-row-group":
              return 4096;
            case "table-header-group":
              return 8192;
            case "table-footer-group":
              return 16384;
            case "table-row":
              return 32768;
            case "table-cell":
              return 65536;
            case "table-column-group":
              return 131072;
            case "table-column":
              return 262144;
            case "table-caption":
              return 524288;
            case "ruby-base":
              return 1048576;
            case "ruby-text":
              return 2097152;
            case "ruby-base-container":
              return 4194304;
            case "ruby-text-container":
              return 8388608;
            case "contents":
              return 16777216;
            case "inline-block":
              return 33554432;
            case "inline-list-item":
              return 67108864;
            case "inline-table":
              return 134217728;
            case "inline-flex":
              return 268435456;
            case "inline-grid":
              return 536870912;
          }
          return 0;
        },
        ut = {
          name: "float",
          initialValue: "none",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "left":
                return 1;
              case "right":
                return 2;
              case "inline-start":
                return 3;
              case "inline-end":
                return 4;
            }
            return 0;
          },
        },
        Ft = {
          name: "letter-spacing",
          initialValue: "0",
          prefix: !1,
          type: 0,
          parse: function (A, e) {
            return !(
              (20 === e.type && "normal" === e.value) ||
              (17 !== e.type && 15 !== e.type)
            )
              ? e.number
              : 0;
          },
        },
        ht = {
          name: "line-break",
          initialValue: ((he = We = We || {}).NORMAL = "normal"),
          prefix: !(he.STRICT = "strict"),
          type: 2,
          parse: function (A, e) {
            return "strict" !== e ? We.NORMAL : We.STRICT;
          },
        },
        dt = {
          name: "line-height",
          initialValue: "normal",
          prefix: !1,
          type: 4,
        },
        ft = {
          name: "list-style-image",
          initialValue: "none",
          type: 0,
          prefix: !1,
          parse: function (A, e) {
            return 20 === e.type && "none" === e.value ? null : Oe(A, e);
          },
        },
        Ht = {
          name: "list-style-position",
          initialValue: "outside",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            return "inside" !== e ? 1 : 0;
          },
        },
        pt = {
          name: "list-style-type",
          initialValue: "none",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "disc":
                return 0;
              case "circle":
                return 1;
              case "square":
                return 2;
              case "decimal":
                return 3;
              case "cjk-decimal":
                return 4;
              case "decimal-leading-zero":
                return 5;
              case "lower-roman":
                return 6;
              case "upper-roman":
                return 7;
              case "lower-greek":
                return 8;
              case "lower-alpha":
                return 9;
              case "upper-alpha":
                return 10;
              case "arabic-indic":
                return 11;
              case "armenian":
                return 12;
              case "bengali":
                return 13;
              case "cambodian":
                return 14;
              case "cjk-earthly-branch":
                return 15;
              case "cjk-heavenly-stem":
                return 16;
              case "cjk-ideographic":
                return 17;
              case "devanagari":
                return 18;
              case "ethiopic-numeric":
                return 19;
              case "georgian":
                return 20;
              case "gujarati":
                return 21;
              case "gurmukhi":
              case "hebrew":
                return 22;
              case "hiragana":
                return 23;
              case "hiragana-iroha":
                return 24;
              case "japanese-formal":
                return 25;
              case "japanese-informal":
                return 26;
              case "kannada":
                return 27;
              case "katakana":
                return 28;
              case "katakana-iroha":
                return 29;
              case "khmer":
                return 30;
              case "korean-hangul-formal":
                return 31;
              case "korean-hanja-formal":
                return 32;
              case "korean-hanja-informal":
                return 33;
              case "lao":
                return 34;
              case "lower-armenian":
                return 35;
              case "malayalam":
                return 36;
              case "mongolian":
                return 37;
              case "myanmar":
                return 38;
              case "oriya":
                return 39;
              case "persian":
                return 40;
              case "simp-chinese-formal":
                return 41;
              case "simp-chinese-informal":
                return 42;
              case "tamil":
                return 43;
              case "telugu":
                return 44;
              case "thai":
                return 45;
              case "tibetan":
                return 46;
              case "trad-chinese-formal":
                return 47;
              case "trad-chinese-informal":
                return 48;
              case "upper-armenian":
                return 49;
              case "disclosure-open":
                return 50;
              case "disclosure-closed":
                return 51;
              default:
                return -1;
            }
          },
        },
        he = function (A) {
          return {
            name: "margin-" + A,
            initialValue: "0",
            prefix: !1,
            type: 4,
          };
        },
        Et = he("top"),
        It = he("right"),
        yt = he("bottom"),
        Kt = he("left"),
        mt = {
          name: "overflow",
          initialValue: "visible",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            return e.filter(_A).map(function (A) {
              switch (A.value) {
                case "hidden":
                  return 1;
                case "scroll":
                  return 2;
                case "clip":
                  return 3;
                case "auto":
                  return 4;
                default:
                  return 0;
              }
            });
          },
        },
        Lt = {
          name: "overflow-wrap",
          initialValue: "normal",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            return "break-word" !== e ? "normal" : "break-word";
          },
        },
        he = function (A) {
          return {
            name: "padding-" + A,
            initialValue: "0",
            prefix: !1,
            type: 3,
            format: "length-percentage",
          };
        },
        bt = he("top"),
        Dt = he("right"),
        vt = he("bottom"),
        xt = he("left"),
        Mt = {
          name: "text-align",
          initialValue: "left",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "right":
                return 2;
              case "center":
              case "justify":
                return 1;
              default:
                return 0;
            }
          },
        },
        St = {
          name: "position",
          initialValue: "static",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "relative":
                return 1;
              case "absolute":
                return 2;
              case "fixed":
                return 3;
              case "sticky":
                return 4;
            }
            return 0;
          },
        },
        Tt = {
          name: "text-shadow",
          initialValue: "none",
          type: 1,
          prefix: !1,
          parse: function (n, A) {
            return 1 === A.length && jA(A[0], "none")
              ? []
              : Ae(A).map(function (A) {
                  for (
                    var e = {
                        color: Le.TRANSPARENT,
                        offsetX: ae,
                        offsetY: ae,
                        blur: ae,
                      },
                      t = 0,
                      r = 0;
                    r < A.length;
                    r++
                  ) {
                    var B = A[r];
                    ee(B)
                      ? (0 === t
                          ? (e.offsetX = B)
                          : 1 === t
                            ? (e.offsetY = B)
                            : (e.blur = B),
                        t++)
                      : (e.color = ue(n, B));
                  }
                  return e;
                });
          },
        },
        Gt = {
          name: "text-transform",
          initialValue: "none",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "uppercase":
                return 2;
              case "lowercase":
                return 1;
              case "capitalize":
                return 3;
            }
            return 0;
          },
        },
        Ot = {
          name: "transform",
          initialValue: "none",
          prefix: !0,
          type: 0,
          parse: function (A, e) {
            if (20 === e.type && "none" === e.value) return null;
            if (18 !== e.type) return null;
            var t = Vt[e.name];
            if (void 0 === t)
              throw new Error(
                'Attempting to parse an unsupported transform function "' +
                  e.name +
                  '"',
              );
            return t(e.values);
          },
        },
        Vt = {
          matrix: function (A) {
            A = A.filter(function (A) {
              return 17 === A.type;
            }).map(function (A) {
              return A.number;
            });
            return 6 === A.length ? A : null;
          },
          matrix3d: function (A) {
            var e = A.filter(function (A) {
                return 17 === A.type;
              }).map(function (A) {
                return A.number;
              }),
              t = e[0],
              r = e[1];
            e[2], e[3];
            var B = e[4],
              n = e[5];
            e[6], e[7], e[8], e[9], e[10], e[11];
            var s = e[12],
              A = e[13];
            return e[14], e[15], 16 === e.length ? [t, r, B, n, s, A] : null;
          },
        },
        he = { type: 16, number: 50, flags: 4 },
        kt = [he, he],
        Rt = {
          name: "transform-origin",
          initialValue: "50% 50%",
          prefix: !0,
          type: 1,
          parse: function (A, e) {
            e = e.filter(te);
            return 2 !== e.length ? kt : [e[0], e[1]];
          },
        },
        Nt = {
          name: "visible",
          initialValue: "none",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "hidden":
                return 1;
              case "collapse":
                return 2;
              default:
                return 0;
            }
          },
        };
      ((he = Ze = Ze || {}).NORMAL = "normal"), (he.BREAK_ALL = "break-all");
      function Pt(A, e) {
        return 0 != (A & e);
      }
      function Xt(A, e, t) {
        return (A = A && A[Math.min(e, A.length - 1)])
          ? t
            ? A.open
            : A.close
          : "";
      }
      var Jt = {
          name: "word-break",
          initialValue: "normal",
          prefix: !(he.KEEP_ALL = "keep-all"),
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "break-all":
                return Ze.BREAK_ALL;
              case "keep-all":
                return Ze.KEEP_ALL;
              default:
                return Ze.NORMAL;
            }
          },
        },
        Yt = {
          name: "z-index",
          initialValue: "auto",
          prefix: !1,
          type: 0,
          parse: function (A, e) {
            if (20 === e.type) return { auto: !0, order: 0 };
            if (ZA(e)) return { auto: !1, order: e.number };
            throw new Error("Invalid z-index number parsed");
          },
        },
        Wt = function (A, e) {
          if (15 === e.type)
            switch (e.unit.toLowerCase()) {
              case "s":
                return 1e3 * e.number;
              case "ms":
                return e.number;
            }
          throw new Error("Unsupported time type");
        },
        Zt = {
          name: "opacity",
          initialValue: "1",
          type: 0,
          prefix: !1,
          parse: function (A, e) {
            return ZA(e) ? e.number : 1;
          },
        },
        _t = {
          name: "text-decoration-color",
          initialValue: "transparent",
          prefix: !1,
          type: 3,
          format: "color",
        },
        qt = {
          name: "text-decoration-line",
          initialValue: "none",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            return e
              .filter(_A)
              .map(function (A) {
                switch (A.value) {
                  case "underline":
                    return 1;
                  case "overline":
                    return 2;
                  case "line-through":
                    return 3;
                  case "none":
                    return 4;
                }
                return 0;
              })
              .filter(function (A) {
                return 0 !== A;
              });
          },
        },
        jt = {
          name: "font-family",
          initialValue: "",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            var t = [],
              r = [];
            return (
              e.forEach(function (A) {
                switch (A.type) {
                  case 20:
                  case 0:
                    t.push(A.value);
                    break;
                  case 17:
                    t.push(A.number.toString());
                    break;
                  case 4:
                    r.push(t.join(" ")), (t.length = 0);
                }
              }),
              t.length && r.push(t.join(" ")),
              r.map(function (A) {
                return -1 === A.indexOf(" ") ? A : "'" + A + "'";
              })
            );
          },
        },
        zt = {
          name: "font-size",
          initialValue: "0",
          prefix: !1,
          type: 3,
          format: "length",
        },
        $t = {
          name: "font-weight",
          initialValue: "normal",
          type: 0,
          prefix: !1,
          parse: function (A, e) {
            return ZA(e) ? e.number : !_A(e) || "bold" !== e.value ? 400 : 700;
          },
        },
        Ar = {
          name: "font-variant",
          initialValue: "none",
          type: 1,
          prefix: !1,
          parse: function (A, e) {
            return e.filter(_A).map(function (A) {
              return A.value;
            });
          },
        },
        er = {
          name: "font-style",
          initialValue: "normal",
          prefix: !1,
          type: 2,
          parse: function (A, e) {
            switch (e) {
              case "oblique":
                return "oblique";
              case "italic":
                return "italic";
              default:
                return "normal";
            }
          },
        },
        tr = {
          name: "content",
          initialValue: "none",
          type: 1,
          prefix: !1,
          parse: function (A, e) {
            if (0 === e.length) return [];
            var t = e[0];
            return 20 === t.type && "none" === t.value ? [] : e;
          },
        },
        rr = {
          name: "counter-increment",
          initialValue: "none",
          prefix: !0,
          type: 1,
          parse: function (A, e) {
            if (0 === e.length) return null;
            var t = e[0];
            if (20 === t.type && "none" === t.value) return null;
            for (var r = [], B = e.filter(zA), n = 0; n < B.length; n++) {
              var s = B[n],
                o = B[n + 1];
              20 === s.type &&
                ((o = o && ZA(o) ? o.number : 1),
                r.push({ counter: s.value, increment: o }));
            }
            return r;
          },
        },
        Br = {
          name: "counter-reset",
          initialValue: "none",
          prefix: !0,
          type: 1,
          parse: function (A, e) {
            if (0 === e.length) return [];
            for (var t = [], r = e.filter(zA), B = 0; B < r.length; B++) {
              var n = r[B],
                s = r[B + 1];
              _A(n) &&
                "none" !== n.value &&
                ((s = s && ZA(s) ? s.number : 0),
                t.push({ counter: n.value, reset: s }));
            }
            return t;
          },
        },
        nr = {
          name: "duration",
          initialValue: "0s",
          prefix: !1,
          type: 1,
          parse: function (e, A) {
            return A.filter(WA).map(function (A) {
              return Wt(e, A);
            });
          },
        },
        sr = {
          name: "quotes",
          initialValue: "none",
          prefix: !0,
          type: 1,
          parse: function (A, e) {
            if (0 === e.length) return null;
            var t = e[0];
            if (20 === t.type && "none" === t.value) return null;
            var r = [],
              B = e.filter(qA);
            if (B.length % 2 != 0) return null;
            for (var n = 0; n < B.length; n += 2) {
              var s = B[n].value,
                o = B[n + 1].value;
              r.push({ open: s, close: o });
            }
            return r;
          },
        },
        or = {
          name: "box-shadow",
          initialValue: "none",
          type: 1,
          prefix: !1,
          parse: function (n, A) {
            return 1 === A.length && jA(A[0], "none")
              ? []
              : Ae(A).map(function (A) {
                  for (
                    var e = {
                        color: 255,
                        offsetX: ae,
                        offsetY: ae,
                        blur: ae,
                        spread: ae,
                        inset: !1,
                      },
                      t = 0,
                      r = 0;
                    r < A.length;
                    r++
                  ) {
                    var B = A[r];
                    jA(B, "inset")
                      ? (e.inset = !0)
                      : ee(B)
                        ? (0 === t
                            ? (e.offsetX = B)
                            : 1 === t
                              ? (e.offsetY = B)
                              : 2 === t
                                ? (e.blur = B)
                                : (e.spread = B),
                          t++)
                        : (e.color = ue(n, B));
                  }
                  return e;
                });
          },
        },
        ir = {
          name: "paint-order",
          initialValue: "normal",
          prefix: !1,
          type: 1,
          parse: function (A, e) {
            var t = [];
            return (
              e.filter(_A).forEach(function (A) {
                switch (A.value) {
                  case "stroke":
                    t.push(1);
                    break;
                  case "fill":
                    t.push(0);
                    break;
                  case "markers":
                    t.push(2);
                }
              }),
              [0, 1, 2].forEach(function (A) {
                -1 === t.indexOf(A) && t.push(A);
              }),
              t
            );
          },
        },
        Qr = {
          name: "-webkit-text-stroke-color",
          initialValue: "currentcolor",
          prefix: !1,
          type: 3,
          format: "color",
        },
        cr = {
          name: "-webkit-text-stroke-width",
          initialValue: "0",
          type: 0,
          prefix: !1,
          parse: function (A, e) {
            return WA(e) ? e.number : 0;
          },
        },
        ar =
          ((gr.prototype.isVisible = function () {
            return (
              0 < this.display && 0 < this.opacity && 0 === this.visibility
            );
          }),
          (gr.prototype.isTransparent = function () {
            return oe(this.backgroundColor);
          }),
          (gr.prototype.isTransformed = function () {
            return null !== this.transform;
          }),
          (gr.prototype.isPositioned = function () {
            return 0 !== this.position;
          }),
          (gr.prototype.isPositionedWithZIndex = function () {
            return this.isPositioned() && !this.zIndex.auto;
          }),
          (gr.prototype.isFloating = function () {
            return 0 !== this.float;
          }),
          (gr.prototype.isInlineLevel = function () {
            return (
              Pt(this.display, 4) ||
              Pt(this.display, 33554432) ||
              Pt(this.display, 268435456) ||
              Pt(this.display, 536870912) ||
              Pt(this.display, 67108864) ||
              Pt(this.display, 134217728)
            );
          }),
          gr);
      function gr(A, e) {
        (this.animationDuration = lr(A, nr, e.animationDuration)),
          (this.backgroundClip = lr(A, be, e.backgroundClip)),
          (this.backgroundColor = lr(A, De, e.backgroundColor)),
          (this.backgroundImage = lr(A, Re, e.backgroundImage)),
          (this.backgroundOrigin = lr(A, Ne, e.backgroundOrigin)),
          (this.backgroundPosition = lr(A, Pe, e.backgroundPosition)),
          (this.backgroundRepeat = lr(A, Xe, e.backgroundRepeat)),
          (this.backgroundSize = lr(A, _e, e.backgroundSize)),
          (this.borderTopColor = lr(A, je, e.borderTopColor)),
          (this.borderRightColor = lr(A, ze, e.borderRightColor)),
          (this.borderBottomColor = lr(A, $e, e.borderBottomColor)),
          (this.borderLeftColor = lr(A, At, e.borderLeftColor)),
          (this.borderTopLeftRadius = lr(A, et, e.borderTopLeftRadius)),
          (this.borderTopRightRadius = lr(A, tt, e.borderTopRightRadius)),
          (this.borderBottomRightRadius = lr(A, rt, e.borderBottomRightRadius)),
          (this.borderBottomLeftRadius = lr(A, Bt, e.borderBottomLeftRadius)),
          (this.borderTopStyle = lr(A, nt, e.borderTopStyle)),
          (this.borderRightStyle = lr(A, st, e.borderRightStyle)),
          (this.borderBottomStyle = lr(A, ot, e.borderBottomStyle)),
          (this.borderLeftStyle = lr(A, it, e.borderLeftStyle)),
          (this.borderTopWidth = lr(A, Qt, e.borderTopWidth)),
          (this.borderRightWidth = lr(A, ct, e.borderRightWidth)),
          (this.borderBottomWidth = lr(A, at, e.borderBottomWidth)),
          (this.borderLeftWidth = lr(A, gt, e.borderLeftWidth)),
          (this.boxShadow = lr(A, or, e.boxShadow)),
          (this.color = lr(A, wt, e.color)),
          (this.direction = lr(A, Ut, e.direction)),
          (this.display = lr(A, lt, e.display)),
          (this.float = lr(A, ut, e.cssFloat)),
          (this.fontFamily = lr(A, jt, e.fontFamily)),
          (this.fontSize = lr(A, zt, e.fontSize)),
          (this.fontStyle = lr(A, er, e.fontStyle)),
          (this.fontVariant = lr(A, Ar, e.fontVariant)),
          (this.fontWeight = lr(A, $t, e.fontWeight)),
          (this.letterSpacing = lr(A, Ft, e.letterSpacing)),
          (this.lineBreak = lr(A, ht, e.lineBreak)),
          (this.lineHeight = lr(A, dt, e.lineHeight)),
          (this.listStyleImage = lr(A, ft, e.listStyleImage)),
          (this.listStylePosition = lr(A, Ht, e.listStylePosition)),
          (this.listStyleType = lr(A, pt, e.listStyleType)),
          (this.marginTop = lr(A, Et, e.marginTop)),
          (this.marginRight = lr(A, It, e.marginRight)),
          (this.marginBottom = lr(A, yt, e.marginBottom)),
          (this.marginLeft = lr(A, Kt, e.marginLeft)),
          (this.opacity = lr(A, Zt, e.opacity));
        var t = lr(A, mt, e.overflow);
        (this.overflowX = t[0]),
          (this.overflowY = t[1 < t.length ? 1 : 0]),
          (this.overflowWrap = lr(A, Lt, e.overflowWrap)),
          (this.paddingTop = lr(A, bt, e.paddingTop)),
          (this.paddingRight = lr(A, Dt, e.paddingRight)),
          (this.paddingBottom = lr(A, vt, e.paddingBottom)),
          (this.paddingLeft = lr(A, xt, e.paddingLeft)),
          (this.paintOrder = lr(A, ir, e.paintOrder)),
          (this.position = lr(A, St, e.position)),
          (this.textAlign = lr(A, Mt, e.textAlign)),
          (this.textDecorationColor = lr(
            A,
            _t,
            null !== (t = e.textDecorationColor) && void 0 !== t ? t : e.color,
          )),
          (this.textDecorationLine = lr(
            A,
            qt,
            null !== (t = e.textDecorationLine) && void 0 !== t
              ? t
              : e.textDecoration,
          )),
          (this.textShadow = lr(A, Tt, e.textShadow)),
          (this.textTransform = lr(A, Gt, e.textTransform)),
          (this.transform = lr(A, Ot, e.transform)),
          (this.transformOrigin = lr(A, Rt, e.transformOrigin)),
          (this.visibility = lr(A, Nt, e.visibility)),
          (this.webkitTextStrokeColor = lr(A, Qr, e.webkitTextStrokeColor)),
          (this.webkitTextStrokeWidth = lr(A, cr, e.webkitTextStrokeWidth)),
          (this.wordBreak = lr(A, Jt, e.wordBreak)),
          (this.zIndex = lr(A, Yt, e.zIndex));
      }
      for (
        var wr = function (A, e) {
            (this.content = lr(A, tr, e.content)),
              (this.quotes = lr(A, sr, e.quotes));
          },
          Ur = function (A, e) {
            (this.counterIncrement = lr(A, rr, e.counterIncrement)),
              (this.counterReset = lr(A, Br, e.counterReset));
          },
          lr = function (A, e, t) {
            var r = new PA(),
              t = null != t ? t.toString() : e.initialValue;
            r.write(t);
            var B = new JA(r.read());
            switch (e.type) {
              case 2:
                var n = B.parseComponentValue();
                return e.parse(A, _A(n) ? n.value : e.initialValue);
              case 0:
                return e.parse(A, B.parseComponentValue());
              case 1:
                return e.parse(A, B.parseComponentValues());
              case 4:
                return B.parseComponentValue();
              case 3:
                switch (e.format) {
                  case "angle":
                    return le(A, B.parseComponentValue());
                  case "color":
                    return ue(A, B.parseComponentValue());
                  case "image":
                    return Oe(A, B.parseComponentValue());
                  case "length":
                    var s = B.parseComponentValue();
                    return ee(s) ? s : ae;
                  case "length-percentage":
                    s = B.parseComponentValue();
                    return te(s) ? s : ae;
                  case "time":
                    return Wt(A, B.parseComponentValue());
                }
            }
          },
          Cr = function (A, e) {
            A = (function (A) {
              switch (A.getAttribute("data-html2canvas-debug")) {
                case "all":
                  return 1;
                case "clone":
                  return 2;
                case "parse":
                  return 3;
                case "render":
                  return 4;
                default:
                  return 0;
              }
            })(A);
            return 1 === A || e === A;
          },
          ur = function (A, e) {
            (this.context = A),
              (this.textNodes = []),
              (this.elements = []),
              (this.flags = 0),
              Cr(e, 3),
              (this.styles = new ar(A, window.getComputedStyle(e, null))),
              JB(e) &&
                (this.styles.animationDuration.some(function (A) {
                  return 0 < A;
                }) && (e.style.animationDuration = "0s"),
                null !== this.styles.transform && (e.style.transform = "none")),
              (this.bounds = f(this.context, e)),
              Cr(e, 4) && (this.flags |= 16);
          },
          Fr =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
          hr = "undefined" == typeof Uint8Array ? [] : new Uint8Array(256),
          dr = 0;
        dr < Fr.length;
        dr++
      )
        hr[Fr.charCodeAt(dr)] = dr;
      function fr(A, e, t) {
        return A.slice
          ? A.slice(e, t)
          : new Uint16Array(Array.prototype.slice.call(A, e, t));
      }
      var Hr =
        ((pr.prototype.get = function (A) {
          var e;
          if (0 <= A) {
            if (A < 55296 || (56319 < A && A <= 65535))
              return (
                (e = this.index[A >> 5]), this.data[(e = (e << 2) + (31 & A))]
              );
            if (A <= 65535)
              return (
                (e = this.index[2048 + ((A - 55296) >> 5)]),
                this.data[(e = (e << 2) + (31 & A))]
              );
            if (A < this.highStart)
              return (
                (e = this.index[(e = 2080 + (A >> 11))]),
                (e = this.index[(e += (A >> 5) & 63)]),
                this.data[(e = (e << 2) + (31 & A))]
              );
            if (A <= 1114111) return this.data[this.highValueIndex];
          }
          return this.errorValue;
        }),
        pr);
      function pr(A, e, t, r, B, n) {
        (this.initialValue = A),
          (this.errorValue = e),
          (this.highStart = t),
          (this.highValueIndex = r),
          (this.index = B),
          (this.data = n);
      }
      for (
        var Er =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
          Ir = "undefined" == typeof Uint8Array ? [] : new Uint8Array(256),
          yr = 0;
        yr < Er.length;
        yr++
      )
        Ir[Er.charCodeAt(yr)] = yr;
      function Kr(A) {
        return kr.get(A);
      }
      function mr(A) {
        var t = (function (A) {
            for (var e = [], t = 0, r = A.length; t < r; ) {
              var B,
                n = A.charCodeAt(t++);
              55296 <= n && n <= 56319 && t < r
                ? 56320 == (64512 & (B = A.charCodeAt(t++)))
                  ? e.push(((1023 & n) << 10) + (1023 & B) + 65536)
                  : (e.push(n), t--)
                : e.push(n);
            }
            return e;
          })(A),
          r = t.length,
          B = 0,
          n = 0,
          s = t.map(Kr);
        return {
          next: function () {
            if (r <= B) return { done: !0, value: null };
            for (
              var A = Rr;
              B < r &&
              (A = (function (A, e) {
                var t = e - 2,
                  r = A[t],
                  B = A[e - 1],
                  e = A[e];
                if (2 === B && 3 === e) return Rr;
                if (2 === B || 3 === B || 4 === B) return "÷";
                if (2 === e || 3 === e || 4 === e) return "÷";
                if (B === Tr && -1 !== [Tr, Gr, Or, Vr].indexOf(e)) return Rr;
                if (!((B !== Or && B !== Gr) || (e !== Gr && 10 !== e)))
                  return Rr;
                if ((B === Vr || 10 === B) && 10 === e) return Rr;
                if (13 === e || 5 === e) return Rr;
                if (7 === e) return Rr;
                if (1 === B) return Rr;
                if (13 === B && 14 === e) {
                  for (; 5 === r; ) r = A[--t];
                  if (14 === r) return Rr;
                }
                if (15 === B && 15 === e) {
                  for (var n = 0; 15 === r; ) n++, (r = A[--t]);
                  if (n % 2 == 0) return Rr;
                }
                return "÷";
              })(s, ++B)) === Rr;

            );
            if (A === Rr && B !== r) return { done: !0, value: null };
            var e = function () {
              for (var A = [], e = 0; e < arguments.length; e++)
                A[e] = arguments[e];
              if (String.fromCodePoint)
                return String.fromCodePoint.apply(String, A);
              var t = A.length;
              if (!t) return "";
              for (var r = [], B = -1, n = ""; ++B < t; ) {
                var s = A[B];
                s <= 65535
                  ? r.push(s)
                  : ((s -= 65536),
                    r.push(55296 + (s >> 10), (s % 1024) + 56320)),
                  (B + 1 === t || 16384 < r.length) &&
                    ((n += String.fromCharCode.apply(String, r)),
                    (r.length = 0));
              }
              return n;
            }.apply(null, t.slice(n, B));
            return (n = B), { value: e, done: !1 };
          },
        };
      }
      function Lr(A) {
        return 0 === A[0] && 255 === A[1] && 0 === A[2] && 255 === A[3];
      }
      var br,
        Dr,
        vr,
        xr,
        Mr,
        Sr,
        Tr = 8,
        Gr = 9,
        Or = 11,
        Vr = 12,
        kr =
          ((vr = (function (A) {
            var e,
              t,
              r,
              B,
              n = 0.75 * A.length,
              s = A.length,
              o = 0;
            "=" === A[A.length - 1] && (n--, "=" === A[A.length - 2] && n--);
            for (
              var n = new (
                  "undefined" != typeof ArrayBuffer &&
                  "undefined" != typeof Uint8Array &&
                  void 0 !== Uint8Array.prototype.slice
                    ? ArrayBuffer
                    : Array
                )(n),
                i = Array.isArray(n) ? n : new Uint8Array(n),
                Q = 0;
              Q < s;
              Q += 4
            )
              (e = hr[A.charCodeAt(Q)]),
                (t = hr[A.charCodeAt(Q + 1)]),
                (r = hr[A.charCodeAt(Q + 2)]),
                (B = hr[A.charCodeAt(Q + 3)]),
                (i[o++] = (e << 2) | (t >> 4)),
                (i[o++] = ((15 & t) << 4) | (r >> 2)),
                (i[o++] = ((3 & r) << 6) | (63 & B));
            return n;
          })(
            (br =
              "AAAAAAAAAAAAEA4AGBkAAFAaAAACAAAAAAAIABAAGAAwADgACAAQAAgAEAAIABAACAAQAAgAEAAIABAACAAQAAgAEAAIABAAQABIAEQATAAIABAACAAQAAgAEAAIABAAVABcAAgAEAAIABAACAAQAGAAaABwAHgAgACIAI4AlgAIABAAmwCjAKgAsAC2AL4AvQDFAMoA0gBPAVYBWgEIAAgACACMANoAYgFkAWwBdAF8AX0BhQGNAZUBlgGeAaMBlQGWAasBswF8AbsBwwF0AcsBYwHTAQgA2wG/AOMBdAF8AekB8QF0AfkB+wHiAHQBfAEIAAMC5gQIAAsCEgIIAAgAFgIeAggAIgIpAggAMQI5AkACygEIAAgASAJQAlgCYAIIAAgACAAKBQoFCgUTBRMFGQUrBSsFCAAIAAgACAAIAAgACAAIAAgACABdAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACABoAmgCrwGvAQgAbgJ2AggAHgEIAAgACADnAXsCCAAIAAgAgwIIAAgACAAIAAgACACKAggAkQKZAggAPADJAAgAoQKkAqwCsgK6AsICCADJAggA0AIIAAgACAAIANYC3gIIAAgACAAIAAgACABAAOYCCAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAkASoB+QIEAAgACAA8AEMCCABCBQgACABJBVAFCAAIAAgACAAIAAgACAAIAAgACABTBVoFCAAIAFoFCABfBWUFCAAIAAgACAAIAAgAbQUIAAgACAAIAAgACABzBXsFfQWFBYoFigWKBZEFigWKBYoFmAWfBaYFrgWxBbkFCAAIAAgACAAIAAgACAAIAAgACAAIAMEFCAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAMgFCADQBQgACAAIAAgACAAIAAgACAAIAAgACAAIAO4CCAAIAAgAiQAIAAgACABAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAD0AggACAD8AggACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIANYFCAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAMDvwAIAAgAJAIIAAgACAAIAAgACAAIAAgACwMTAwgACAB9BOsEGwMjAwgAKwMyAwsFYgE3A/MEPwMIAEUDTQNRAwgAWQOsAGEDCAAIAAgACAAIAAgACABpAzQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFOgU0BTUFNgU3BTgFOQU6BTQFNQU2BTcFOAU5BToFNAU1BTYFNwU4BTkFIQUoBSwFCAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACABtAwgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACABMAEwACAAIAAgACAAIABgACAAIAAgACAC/AAgACAAyAQgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACACAAIAAwAAgACAAIAAgACAAIAAgACAAIAAAARABIAAgACAAIABQASAAIAAgAIABwAEAAjgCIABsAqAC2AL0AigDQAtwC+IJIQqVAZUBWQqVAZUBlQGVAZUBlQGrC5UBlQGVAZUBlQGVAZUBlQGVAXsKlQGVAbAK6wsrDGUMpQzlDJUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAZUBlQGVAfAKAAuZA64AtwCJALoC6ADwAAgAuACgA/oEpgO6AqsD+AAIAAgAswMIAAgACAAIAIkAuwP5AfsBwwPLAwgACAAIAAgACADRA9kDCAAIAOED6QMIAAgACAAIAAgACADuA/YDCAAIAP4DyQAIAAgABgQIAAgAXQAOBAgACAAIAAgACAAIABMECAAIAAgACAAIAAgACAD8AAQBCAAIAAgAGgQiBCoECAExBAgAEAEIAAgACAAIAAgACAAIAAgACAAIAAgACAA4BAgACABABEYECAAIAAgATAQYAQgAVAQIAAgACAAIAAgACAAIAAgACAAIAFoECAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAOQEIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAB+BAcACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAEABhgSMBAgACAAIAAgAlAQIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAwAEAAQABAADAAMAAwADAAQABAAEAAQABAAEAAQABHATAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAdQMIAAgACAAIAAgACAAIAMkACAAIAAgAfQMIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACACFA4kDCAAIAAgACAAIAOcBCAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAIcDCAAIAAgACAAIAAgACAAIAAgACAAIAJEDCAAIAAgACADFAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACABgBAgAZgQIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAbAQCBXIECAAIAHkECAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACABAAJwEQACjBKoEsgQIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAC6BMIECAAIAAgACAAIAAgACABmBAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAxwQIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAGYECAAIAAgAzgQIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAigWKBYoFigWKBYoFigWKBd0FXwUIAOIF6gXxBYoF3gT5BQAGCAaKBYoFigWKBYoFigWKBYoFigWKBYoFigXWBIoFigWKBYoFigWKBYoFigWKBYsFEAaKBYoFigWKBYoFigWKBRQGCACKBYoFigWKBQgACAAIANEECAAIABgGigUgBggAJgYIAC4GMwaKBYoF0wQ3Bj4GigWKBYoFigWKBYoFigWKBYoFigWKBYoFigUIAAgACAAIAAgACAAIAAgAigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWKBYoFigWLBf///////wQABAAEAAQABAAEAAQABAAEAAQAAwAEAAQAAgAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAQADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAUAAAAFAAUAAAAFAAUAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUAAQAAAAUABQAFAAUABQAFAAAAAAAFAAUAAAAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAFAAUAAQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABwAFAAUABQAFAAAABwAHAAcAAAAHAAcABwAFAAEAAAAAAAAAAAAAAAAAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABwAFAAUABQAFAAcABwAFAAUAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAQABAAAAAAAAAAAAAAAFAAUABQAFAAAABwAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAHAAcABwAHAAcAAAAHAAcAAAAAAAUABQAHAAUAAQAHAAEABwAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABwABAAUABQAFAAUAAAAAAAAAAAAAAAEAAQABAAEAAQABAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABwAFAAUAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUAAQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABQANAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAABQAHAAUABQAFAAAAAAAAAAcABQAFAAUABQAFAAQABAAEAAQABAAEAAQABAAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUAAAAFAAUABQAFAAUAAAAFAAUABQAAAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAAAAAAAAAAAAUABQAFAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAHAAUAAAAHAAcABwAFAAUABQAFAAUABQAFAAUABwAHAAcABwAFAAcABwAAAAUABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABwAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAUABwAHAAUABQAFAAUAAAAAAAcABwAAAAAABwAHAAUAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAABQAFAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAABwAHAAcABQAFAAAAAAAAAAAABQAFAAAAAAAFAAUABQAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAFAAUABQAFAAUAAAAFAAUABwAAAAcABwAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAFAAUABwAFAAUABQAFAAAAAAAHAAcAAAAAAAcABwAFAAAAAAAAAAAAAAAAAAAABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAcABwAAAAAAAAAHAAcABwAAAAcABwAHAAUAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAABQAHAAcABwAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABwAHAAcABwAAAAUABQAFAAAABQAFAAUABQAAAAAAAAAAAAAAAAAAAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAcABQAHAAcABQAHAAcAAAAFAAcABwAAAAcABwAFAAUAAAAAAAAAAAAAAAAAAAAFAAUAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAcABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAUABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAAAAAAAAAFAAcABwAFAAUABQAAAAUAAAAHAAcABwAHAAcABwAHAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAHAAUABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAABwAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAUAAAAFAAAAAAAAAAAABwAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABwAFAAUABQAFAAUAAAAFAAUAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABwAFAAUABQAFAAUABQAAAAUABQAHAAcABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABQAFAAAAAAAAAAAABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAcABQAFAAAAAAAAAAAAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAHAAUABQAFAAUABQAFAAUABwAHAAcABwAHAAcABwAHAAUABwAHAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABwAHAAcABwAFAAUABwAHAAcAAAAAAAAAAAAHAAcABQAHAAcABwAHAAcABwAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAcABwAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABQAHAAUABQAFAAUABQAFAAUAAAAFAAAABQAAAAAABQAFAAUABQAFAAUABQAFAAcABwAHAAcABwAHAAUABQAFAAUABQAFAAUABQAFAAUAAAAAAAUABQAFAAUABQAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABwAFAAcABwAHAAcABwAFAAcABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAUABQAFAAUABwAHAAUABQAHAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAcABQAFAAcABwAHAAUABwAFAAUABQAHAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAcABwAHAAcABwAHAAUABQAFAAUABQAFAAUABQAHAAcABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUAAAAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAcABQAFAAUABQAFAAUABQAAAAAAAAAAAAUAAAAAAAAAAAAAAAAABQAAAAAABwAFAAUAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAAABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUAAAAFAAUABQAFAAUABQAFAAUABQAFAAAAAAAAAAAABQAAAAAAAAAFAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAUABQAHAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABwAHAAcABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAUABQAFAAUABQAHAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAcABwAFAAUABQAFAAcABwAFAAUABwAHAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAFAAcABwAFAAUABwAHAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAFAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAFAAUABQAAAAAABQAFAAAAAAAAAAAAAAAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABQAFAAcABwAAAAAAAAAAAAAABwAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABwAFAAcABwAFAAcABwAAAAcABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAAAAAAAAAAAAAAAAAFAAUABQAAAAUABQAAAAAAAAAAAAAABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAAAAAAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABQAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABwAFAAUABQAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAcABQAFAAUABQAFAAUABQAFAAUABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABwAFAAUABQAHAAcABQAHAAUABQAAAAAAAAAAAAAAAAAFAAAABwAHAAcABQAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABwAHAAcABwAAAAAABwAHAAAAAAAHAAcABwAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAAAAAAFAAUABQAFAAUABQAFAAAAAAAAAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABwAFAAUABQAFAAUABQAFAAUABwAHAAUABQAFAAcABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAHAAcABQAFAAUABQAFAAUABwAFAAcABwAFAAcABQAFAAcABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAHAAcABQAFAAUABQAAAAAABwAHAAcABwAFAAUABwAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABwAHAAUABQAFAAUABQAFAAUABQAHAAcABQAHAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABwAFAAcABwAFAAUABQAFAAUABQAHAAUAAAAAAAAAAAAAAAAAAAAAAAcABwAFAAUABQAFAAcABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABwAFAAUABQAFAAUABQAFAAUABQAHAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABwAFAAUABQAFAAAAAAAFAAUABwAHAAcABwAFAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABwAHAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABQAFAAUABQAFAAUABQAAAAUABQAFAAUABQAFAAcABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUAAAAHAAUABQAFAAUABQAFAAUABwAFAAUABwAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUAAAAAAAAABQAAAAUABQAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAcABwAHAAcAAAAFAAUAAAAHAAcABQAHAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABwAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAAAAAAAAAAAAAAAAAAABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAAAAUABQAFAAAAAAAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAAAAAAAAAAABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUABQAFAAUABQAAAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABQAAAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAAAAAABQAFAAUABQAFAAUABQAAAAUABQAAAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUABQAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQAFAAUABQAFAAUABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAFAAUABQAFAAUADgAOAA4ADgAOAA4ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAAAAAAAAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAMAAwADAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkAAAAAAAAAAAAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAKAAoACgAAAAAAAAAAAAsADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwACwAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADgAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAA4ADgAOAA4ADgAOAA4ADgAOAAAAAAAAAAAADgAOAA4AAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAA4ADgAAAA4ADgAOAA4ADgAOAAAADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4AAAAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4AAAAAAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAAAA4AAAAOAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAADgAAAAAAAAAAAA4AAAAOAAAAAAAAAAAADgAOAA4AAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAOAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADgAOAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAADgAOAA4ADgAOAA4ADgAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAAAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAA4ADgAOAA4ADgAOAA4ADgAOAAAADgAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4AAAAAAAAAAAAAAAAADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAA4ADgAOAA4ADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOAA4ADgAOAA4AAAAAAAAAAAAAAAAAAAAAAA4ADgAOAA4ADgAOAA4ADgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4AAAAOAA4ADgAOAA4ADgAAAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4ADgAOAA4AAAAAAAAAAAA="),
          )),
          (xr = Array.isArray(vr)
            ? (function (A) {
                for (var e = A.length, t = [], r = 0; r < e; r += 4)
                  t.push(
                    (A[r + 3] << 24) |
                      (A[r + 2] << 16) |
                      (A[r + 1] << 8) |
                      A[r],
                  );
                return t;
              })(vr)
            : new Uint32Array(vr)),
          (Mr = Array.isArray(vr)
            ? (function (A) {
                for (var e = A.length, t = [], r = 0; r < e; r += 2)
                  t.push((A[r + 1] << 8) | A[r]);
                return t;
              })(vr)
            : new Uint16Array(vr)),
          (br = fr(Mr, 12, xr[4] / 2)),
          (Dr =
            2 === xr[5]
              ? fr(Mr, (24 + xr[4]) / 2)
              : ((vr = xr),
                (Mr = Math.ceil((24 + xr[4]) / 4)),
                vr.slice
                  ? vr.slice(Mr, Dr)
                  : new Uint32Array(Array.prototype.slice.call(vr, Mr, Dr)))),
          new Hr(xr[0], xr[1], xr[2], xr[3], br, Dr)),
        Rr = "×",
        Nr = function (A, e, t, r, B) {
          var n = "http://www.w3.org/2000/svg",
            s = document.createElementNS(n, "svg"),
            n = document.createElementNS(n, "foreignObject");
          return (
            s.setAttributeNS(null, "width", A.toString()),
            s.setAttributeNS(null, "height", e.toString()),
            n.setAttributeNS(null, "width", "100%"),
            n.setAttributeNS(null, "height", "100%"),
            n.setAttributeNS(null, "x", t.toString()),
            n.setAttributeNS(null, "y", r.toString()),
            n.setAttributeNS(null, "externalResourcesRequired", "true"),
            s.appendChild(n),
            n.appendChild(B),
            s
          );
        },
        Pr = function (r) {
          return new Promise(function (A, e) {
            var t = new Image();
            (t.onload = function () {
              return A(t);
            }),
              (t.onerror = e),
              (t.src =
                "data:image/svg+xml;charset=utf-8," +
                encodeURIComponent(new XMLSerializer().serializeToString(r)));
          });
        },
        Xr = {
          get SUPPORT_RANGE_BOUNDS() {
            var A = (function (A) {
              if (A.createRange) {
                var e = A.createRange();
                if (e.getBoundingClientRect) {
                  var t = A.createElement("boundtest");
                  (t.style.height = "123px"),
                    (t.style.display = "block"),
                    A.body.appendChild(t),
                    e.selectNode(t);
                  (e = e.getBoundingClientRect()), (e = Math.round(e.height));
                  if ((A.body.removeChild(t), 123 === e)) return !0;
                }
              }
              return !1;
            })(document);
            return (
              Object.defineProperty(Xr, "SUPPORT_RANGE_BOUNDS", { value: A }), A
            );
          },
          get SUPPORT_WORD_BREAKING() {
            var A =
              Xr.SUPPORT_RANGE_BOUNDS &&
              (function (A) {
                var e = A.createElement("boundtest");
                (e.style.width = "50px"),
                  (e.style.display = "block"),
                  (e.style.fontSize = "12px"),
                  (e.style.letterSpacing = "0px"),
                  (e.style.wordSpacing = "0px"),
                  A.body.appendChild(e);
                var r = A.createRange();
                e.innerHTML =
                  "function" == typeof "".repeat ? "&#128104;".repeat(10) : "";
                var B = e.firstChild,
                  t = Q(B.data).map(function (A) {
                    return g(A);
                  }),
                  n = 0,
                  s = {},
                  t = t.every(function (A, e) {
                    r.setStart(B, n), r.setEnd(B, n + A.length);
                    var t = r.getBoundingClientRect();
                    n += A.length;
                    A = t.x > s.x || t.y > s.y;
                    return (s = t), 0 === e || A;
                  });
                return A.body.removeChild(e), t;
              })(document);
            return (
              Object.defineProperty(Xr, "SUPPORT_WORD_BREAKING", { value: A }),
              A
            );
          },
          get SUPPORT_SVG_DRAWING() {
            var A = (function (A) {
              var e = new Image(),
                t = A.createElement("canvas"),
                A = t.getContext("2d");
              if (!A) return !1;
              e.src =
                "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'></svg>";
              try {
                A.drawImage(e, 0, 0), t.toDataURL();
              } catch (A) {
                return !1;
              }
              return !0;
            })(document);
            return (
              Object.defineProperty(Xr, "SUPPORT_SVG_DRAWING", { value: A }), A
            );
          },
          get SUPPORT_FOREIGNOBJECT_DRAWING() {
            var A =
              "function" == typeof Array.from &&
              "function" == typeof window.fetch
                ? (function (t) {
                    var A = t.createElement("canvas"),
                      r = 100;
                    (A.width = r), (A.height = r);
                    var B = A.getContext("2d");
                    if (!B) return Promise.reject(!1);
                    (B.fillStyle = "rgb(0, 255, 0)"), B.fillRect(0, 0, r, r);
                    var e = new Image(),
                      n = A.toDataURL();
                    e.src = n;
                    e = Nr(r, r, 0, 0, e);
                    return (
                      (B.fillStyle = "red"),
                      B.fillRect(0, 0, r, r),
                      Pr(e)
                        .then(function (A) {
                          B.drawImage(A, 0, 0);
                          var e = B.getImageData(0, 0, r, r).data;
                          (B.fillStyle = "red"), B.fillRect(0, 0, r, r);
                          A = t.createElement("div");
                          return (
                            (A.style.backgroundImage = "url(" + n + ")"),
                            (A.style.height = "100px"),
                            Lr(e) ? Pr(Nr(r, r, 0, 0, A)) : Promise.reject(!1)
                          );
                        })
                        .then(function (A) {
                          return (
                            B.drawImage(A, 0, 0),
                            Lr(B.getImageData(0, 0, r, r).data)
                          );
                        })
                        .catch(function () {
                          return !1;
                        })
                    );
                  })(document)
                : Promise.resolve(!1);
            return (
              Object.defineProperty(Xr, "SUPPORT_FOREIGNOBJECT_DRAWING", {
                value: A,
              }),
              A
            );
          },
          get SUPPORT_CORS_IMAGES() {
            var A = void 0 !== new Image().crossOrigin;
            return (
              Object.defineProperty(Xr, "SUPPORT_CORS_IMAGES", { value: A }), A
            );
          },
          get SUPPORT_RESPONSE_TYPE() {
            var A = "string" == typeof new XMLHttpRequest().responseType;
            return (
              Object.defineProperty(Xr, "SUPPORT_RESPONSE_TYPE", { value: A }),
              A
            );
          },
          get SUPPORT_CORS_XHR() {
            var A = "withCredentials" in new XMLHttpRequest();
            return (
              Object.defineProperty(Xr, "SUPPORT_CORS_XHR", { value: A }), A
            );
          },
          get SUPPORT_NATIVE_TEXT_SEGMENTATION() {
            var A = !("undefined" == typeof Intl || !Intl.Segmenter);
            return (
              Object.defineProperty(Xr, "SUPPORT_NATIVE_TEXT_SEGMENTATION", {
                value: A,
              }),
              A
            );
          },
        },
        Jr = function (A, e) {
          (this.text = A), (this.bounds = e);
        },
        Yr = function (A, e) {
          var t = e.ownerDocument;
          if (t) {
            var r = t.createElement("html2canvaswrapper");
            r.appendChild(e.cloneNode(!0));
            t = e.parentNode;
            if (t) {
              t.replaceChild(r, e);
              A = f(A, r);
              return r.firstChild && t.replaceChild(r.firstChild, r), A;
            }
          }
          return d.EMPTY;
        },
        Wr = function (A, e, t) {
          var r = A.ownerDocument;
          if (!r) throw new Error("Node has no owner document");
          r = r.createRange();
          return r.setStart(A, e), r.setEnd(A, e + t), r;
        },
        Zr = function (A) {
          if (Xr.SUPPORT_NATIVE_TEXT_SEGMENTATION) {
            var e = new Intl.Segmenter(void 0, { granularity: "grapheme" });
            return Array.from(e.segment(A)).map(function (A) {
              return A.segment;
            });
          }
          return (function (A) {
            for (var e, t = mr(A), r = []; !(e = t.next()).done; )
              e.value && r.push(e.value.slice());
            return r;
          })(A);
        },
        _r = function (A, e) {
          return 0 !== e.letterSpacing
            ? Zr(A)
            : (function (A, e) {
                if (Xr.SUPPORT_NATIVE_TEXT_SEGMENTATION) {
                  var t = new Intl.Segmenter(void 0, { granularity: "word" });
                  return Array.from(t.segment(A)).map(function (A) {
                    return A.segment;
                  });
                }
                return jr(A, e);
              })(A, e);
        },
        qr = [32, 160, 4961, 65792, 65793, 4153, 4241],
        jr = function (A, e) {
          for (
            var t,
              r = wA(A, {
                lineBreak: e.lineBreak,
                wordBreak:
                  "break-word" === e.overflowWrap ? "break-word" : e.wordBreak,
              }),
              B = [];
            !(t = r.next()).done;

          )
            !(function () {
              var A, e;
              t.value &&
                ((A = t.value.slice()),
                (A = Q(A)),
                (e = ""),
                A.forEach(function (A) {
                  -1 === qr.indexOf(A)
                    ? (e += g(A))
                    : (e.length && B.push(e), B.push(g(A)), (e = ""));
                }),
                e.length && B.push(e));
            })();
          return B;
        },
        zr = function (A, e, t) {
          var B, n, s, o, i;
          (this.text = $r(e.data, t.textTransform)),
            (this.textBounds =
              ((B = A),
              (A = this.text),
              (s = e),
              (A = _r(A, (n = t))),
              (o = []),
              (i = 0),
              A.forEach(function (A) {
                var e, t, r;
                n.textDecorationLine.length || 0 < A.trim().length
                  ? Xr.SUPPORT_RANGE_BOUNDS
                    ? 1 < (r = Wr(s, i, A.length).getClientRects()).length
                      ? ((e = Zr(A)),
                        (t = 0),
                        e.forEach(function (A) {
                          o.push(
                            new Jr(
                              A,
                              d.fromDOMRectList(
                                B,
                                Wr(s, t + i, A.length).getClientRects(),
                              ),
                            ),
                          ),
                            (t += A.length);
                        }))
                      : o.push(new Jr(A, d.fromDOMRectList(B, r)))
                    : ((r = s.splitText(A.length)),
                      o.push(new Jr(A, Yr(B, s))),
                      (s = r))
                  : Xr.SUPPORT_RANGE_BOUNDS || (s = s.splitText(A.length)),
                  (i += A.length);
              }),
              o));
        },
        $r = function (A, e) {
          switch (e) {
            case 1:
              return A.toLowerCase();
            case 3:
              return A.replace(AB, eB);
            case 2:
              return A.toUpperCase();
            default:
              return A;
          }
        },
        AB = /(^|\s|:|-|\(|\))([a-z])/g,
        eB = function (A, e, t) {
          return 0 < A.length ? e + t.toUpperCase() : A;
        },
        tB = (A(rB, (Sr = ur)), rB);
      function rB(A, e) {
        A = Sr.call(this, A, e) || this;
        return (
          (A.src = e.currentSrc || e.src),
          (A.intrinsicWidth = e.naturalWidth),
          (A.intrinsicHeight = e.naturalHeight),
          A.context.cache.addImage(A.src),
          A
        );
      }
      var BB,
        nB = (A(sB, (BB = ur)), sB);
      function sB(A, e) {
        A = BB.call(this, A, e) || this;
        return (
          (A.canvas = e),
          (A.intrinsicWidth = e.width),
          (A.intrinsicHeight = e.height),
          A
        );
      }
      var oB,
        iB = (A(QB, (oB = ur)), QB);
      function QB(A, e) {
        var t = oB.call(this, A, e) || this,
          r = new XMLSerializer(),
          A = f(A, e);
        return (
          e.setAttribute("width", A.width + "px"),
          e.setAttribute("height", A.height + "px"),
          (t.svg =
            "data:image/svg+xml," + encodeURIComponent(r.serializeToString(e))),
          (t.intrinsicWidth = e.width.baseVal.value),
          (t.intrinsicHeight = e.height.baseVal.value),
          t.context.cache.addImage(t.svg),
          t
        );
      }
      var cB,
        aB = (A(gB, (cB = ur)), gB);
      function gB(A, e) {
        A = cB.call(this, A, e) || this;
        return (A.value = e.value), A;
      }
      var wB,
        UB = (A(lB, (wB = ur)), lB);
      function lB(A, e) {
        A = wB.call(this, A, e) || this;
        return (
          (A.start = e.start),
          (A.reversed = "boolean" == typeof e.reversed && !0 === e.reversed),
          A
        );
      }
      var CB,
        uB = [{ type: 15, flags: 0, unit: "px", number: 3 }],
        FB = [{ type: 16, flags: 0, number: 50 }],
        hB = "checkbox",
        dB = "radio",
        fB = "password",
        HB = 707406591,
        pB = (A(EB, (CB = ur)), EB);
      function EB(A, e) {
        var t = CB.call(this, A, e) || this;
        switch (
          ((t.type = e.type.toLowerCase()),
          (t.checked = e.checked),
          (t.value =
            0 ===
            (e =
              (A = e).type === fB
                ? new Array(A.value.length + 1).join("•")
                : A.value).length
              ? A.placeholder || ""
              : e),
          (t.type !== hB && t.type !== dB) ||
            ((t.styles.backgroundColor = 3739148031),
            (t.styles.borderTopColor =
              t.styles.borderRightColor =
              t.styles.borderBottomColor =
              t.styles.borderLeftColor =
                2779096575),
            (t.styles.borderTopWidth =
              t.styles.borderRightWidth =
              t.styles.borderBottomWidth =
              t.styles.borderLeftWidth =
                1),
            (t.styles.borderTopStyle =
              t.styles.borderRightStyle =
              t.styles.borderBottomStyle =
              t.styles.borderLeftStyle =
                1),
            (t.styles.backgroundClip = [0]),
            (t.styles.backgroundOrigin = [0]),
            (t.bounds =
              (e = t.bounds).width > e.height
                ? new d(
                    e.left + (e.width - e.height) / 2,
                    e.top,
                    e.height,
                    e.height,
                  )
                : e.width < e.height
                  ? new d(
                      e.left,
                      e.top + (e.height - e.width) / 2,
                      e.width,
                      e.width,
                    )
                  : e)),
          t.type)
        ) {
          case hB:
            t.styles.borderTopRightRadius =
              t.styles.borderTopLeftRadius =
              t.styles.borderBottomRightRadius =
              t.styles.borderBottomLeftRadius =
                uB;
            break;
          case dB:
            t.styles.borderTopRightRadius =
              t.styles.borderTopLeftRadius =
              t.styles.borderBottomRightRadius =
              t.styles.borderBottomLeftRadius =
                FB;
        }
        return t;
      }
      var IB,
        yB = (A(KB, (IB = ur)), KB);
      function KB(A, e) {
        (A = IB.call(this, A, e) || this),
          (e = e.options[e.selectedIndex || 0]);
        return (A.value = (e && e.text) || ""), A;
      }
      var mB,
        LB = (A(bB, (mB = ur)), bB);
      function bB(A, e) {
        A = mB.call(this, A, e) || this;
        return (A.value = e.value), A;
      }
      var DB,
        vB = (A(xB, (DB = ur)), xB);
      function xB(A, e) {
        var t,
          r,
          B = DB.call(this, A, e) || this;
        (B.src = e.src),
          (B.width = parseInt(e.width, 10) || 0),
          (B.height = parseInt(e.height, 10) || 0),
          (B.backgroundColor = B.styles.backgroundColor);
        try {
          e.contentWindow &&
            e.contentWindow.document &&
            e.contentWindow.document.documentElement &&
            ((B.tree = kB(A, e.contentWindow.document.documentElement)),
            (t = e.contentWindow.document.documentElement
              ? fe(
                  A,
                  getComputedStyle(e.contentWindow.document.documentElement)
                    .backgroundColor,
                )
              : Le.TRANSPARENT),
            (r = e.contentWindow.document.body
              ? fe(
                  A,
                  getComputedStyle(e.contentWindow.document.body)
                    .backgroundColor,
                )
              : Le.TRANSPARENT),
            (B.backgroundColor = oe(t)
              ? oe(r)
                ? B.styles.backgroundColor
                : r
              : t));
        } catch (A) {}
        return B;
      }
      function MB(A) {
        return "VIDEO" === A.tagName;
      }
      function SB(A) {
        return "STYLE" === A.tagName;
      }
      function TB(A) {
        return 0 < A.tagName.indexOf("-");
      }
      var GB = ["OL", "UL", "MENU"],
        OB = function (e, A, t, r) {
          for (var B = A.firstChild; B; B = s) {
            var n,
              s = B.nextSibling;
            PB(B) && 0 < B.data.trim().length
              ? t.textNodes.push(new zr(e, B, t.styles))
              : XB(B) &&
                (rn(B) && B.assignedNodes
                  ? B.assignedNodes().forEach(function (A) {
                      return OB(e, A, t, r);
                    })
                  : (n = VB(e, B)).styles.isVisible() &&
                    (RB(B, n, r)
                      ? (n.flags |= 4)
                      : NB(n.styles) && (n.flags |= 2),
                    -1 !== GB.indexOf(B.tagName) && (n.flags |= 8),
                    t.elements.push(n),
                    B.slot,
                    B.shadowRoot
                      ? OB(e, B.shadowRoot, n, r)
                      : en(B) || qB(B) || tn(B) || OB(e, B, n, r)));
          }
        },
        VB = function (A, e) {
          return new (
            $B(e)
              ? tB
              : zB(e)
                ? nB
                : qB(e)
                  ? iB
                  : WB(e)
                    ? aB
                    : ZB(e)
                      ? UB
                      : _B(e)
                        ? pB
                        : tn(e)
                          ? yB
                          : en(e)
                            ? LB
                            : An(e)
                              ? vB
                              : ur
          )(A, e);
        },
        kB = function (A, e) {
          var t = VB(A, e);
          return (t.flags |= 4), OB(A, e, t, t), t;
        },
        RB = function (A, e, t) {
          return (
            e.styles.isPositionedWithZIndex() ||
            e.styles.opacity < 1 ||
            e.styles.isTransformed() ||
            (jB(A) && t.styles.isTransparent())
          );
        },
        NB = function (A) {
          return A.isPositioned() || A.isFloating();
        },
        PB = function (A) {
          return A.nodeType === Node.TEXT_NODE;
        },
        XB = function (A) {
          return A.nodeType === Node.ELEMENT_NODE;
        },
        JB = function (A) {
          return XB(A) && void 0 !== A.style && !YB(A);
        },
        YB = function (A) {
          return "object" == typeof A.className;
        },
        WB = function (A) {
          return "LI" === A.tagName;
        },
        ZB = function (A) {
          return "OL" === A.tagName;
        },
        _B = function (A) {
          return "INPUT" === A.tagName;
        },
        qB = function (A) {
          return "svg" === A.tagName;
        },
        jB = function (A) {
          return "BODY" === A.tagName;
        },
        zB = function (A) {
          return "CANVAS" === A.tagName;
        },
        $B = function (A) {
          return "IMG" === A.tagName;
        },
        An = function (A) {
          return "IFRAME" === A.tagName;
        },
        en = function (A) {
          return "TEXTAREA" === A.tagName;
        },
        tn = function (A) {
          return "SELECT" === A.tagName;
        },
        rn = function (A) {
          return "SLOT" === A.tagName;
        },
        Bn =
          ((nn.prototype.getCounterValue = function (A) {
            A = this.counters[A];
            return A && A.length ? A[A.length - 1] : 1;
          }),
          (nn.prototype.getCounterValues = function (A) {
            A = this.counters[A];
            return A || [];
          }),
          (nn.prototype.pop = function (A) {
            var e = this;
            A.forEach(function (A) {
              return e.counters[A].pop();
            });
          }),
          (nn.prototype.parse = function (A) {
            var t = this,
              e = A.counterIncrement,
              A = A.counterReset,
              r = !0;
            null !== e &&
              e.forEach(function (A) {
                var e = t.counters[A.counter];
                e &&
                  0 !== A.increment &&
                  ((r = !1),
                  e.length || e.push(1),
                  (e[Math.max(0, e.length - 1)] += A.increment));
              });
            var B = [];
            return (
              r &&
                A.forEach(function (A) {
                  var e = t.counters[A.counter];
                  B.push(A.counter),
                    (e = e || (t.counters[A.counter] = [])).push(A.reset);
                }),
              B
            );
          }),
          nn);
      function nn() {
        this.counters = {};
      }
      function sn(r, A, e, B, t, n) {
        return r < A || e < r
          ? Fn(r, t, 0 < n.length)
          : B.integers.reduce(function (A, e, t) {
              for (; e <= r; ) (r -= e), (A += B.values[t]);
              return A;
            }, "") + n;
      }
      function on(A, e, t, r) {
        for (var B = ""; t || A--, (B = r(A) + B), e <= (A /= e) * e; );
        return B;
      }
      function Qn(A, e, t, r, B) {
        var n = t - e + 1;
        return (
          (A < 0 ? "-" : "") +
          (on(Math.abs(A), n, r, function (A) {
            return g(Math.floor(A % n) + e);
          }) +
            B)
        );
      }
      function cn(A, e, t) {
        void 0 === t && (t = ". ");
        var r = e.length;
        return (
          on(Math.abs(A), r, !1, function (A) {
            return e[Math.floor(A % r)];
          }) + t
        );
      }
      function an(A, e, t, r, B, n) {
        if (A < -9999 || 9999 < A) return Fn(A, 4, 0 < B.length);
        var s = Math.abs(A),
          o = B;
        if (0 === s) return e[0] + o;
        for (var i = 0; 0 < s && i <= 4; i++) {
          var Q = s % 10;
          0 == Q && Pt(n, 1) && "" !== o
            ? (o = e[Q] + o)
            : 1 < Q ||
                (1 == Q && 0 === i) ||
                (1 == Q && 1 === i && Pt(n, 2)) ||
                (1 == Q && 1 === i && Pt(n, 4) && 100 < A) ||
                (1 == Q && 1 < i && Pt(n, 8))
              ? (o = e[Q] + (0 < i ? t[i - 1] : "") + o)
              : 1 == Q && 0 < i && (o = t[i - 1] + o),
            (s = Math.floor(s / 10));
        }
        return (A < 0 ? r : "") + o;
      }
      var gn,
        wn = {
          integers: [1e3, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1],
          values: [
            "M",
            "CM",
            "D",
            "CD",
            "C",
            "XC",
            "L",
            "XL",
            "X",
            "IX",
            "V",
            "IV",
            "I",
          ],
        },
        Un = {
          integers: [
            9e3, 8e3, 7e3, 6e3, 5e3, 4e3, 3e3, 2e3, 1e3, 900, 800, 700, 600,
            500, 400, 300, 200, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 9, 8,
            7, 6, 5, 4, 3, 2, 1,
          ],
          values: [
            "Ք",
            "Փ",
            "Ւ",
            "Ց",
            "Ր",
            "Տ",
            "Վ",
            "Ս",
            "Ռ",
            "Ջ",
            "Պ",
            "Չ",
            "Ո",
            "Շ",
            "Ն",
            "Յ",
            "Մ",
            "Ճ",
            "Ղ",
            "Ձ",
            "Հ",
            "Կ",
            "Ծ",
            "Խ",
            "Լ",
            "Ի",
            "Ժ",
            "Թ",
            "Ը",
            "Է",
            "Զ",
            "Ե",
            "Դ",
            "Գ",
            "Բ",
            "Ա",
          ],
        },
        ln = {
          integers: [
            1e4, 9e3, 8e3, 7e3, 6e3, 5e3, 4e3, 3e3, 2e3, 1e3, 400, 300, 200,
            100, 90, 80, 70, 60, 50, 40, 30, 20, 19, 18, 17, 16, 15, 10, 9, 8,
            7, 6, 5, 4, 3, 2, 1,
          ],
          values: [
            "י׳",
            "ט׳",
            "ח׳",
            "ז׳",
            "ו׳",
            "ה׳",
            "ד׳",
            "ג׳",
            "ב׳",
            "א׳",
            "ת",
            "ש",
            "ר",
            "ק",
            "צ",
            "פ",
            "ע",
            "ס",
            "נ",
            "מ",
            "ל",
            "כ",
            "יט",
            "יח",
            "יז",
            "טז",
            "טו",
            "י",
            "ט",
            "ח",
            "ז",
            "ו",
            "ה",
            "ד",
            "ג",
            "ב",
            "א",
          ],
        },
        Cn = {
          integers: [
            1e4, 9e3, 8e3, 7e3, 6e3, 5e3, 4e3, 3e3, 2e3, 1e3, 900, 800, 700,
            600, 500, 400, 300, 200, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 9,
            8, 7, 6, 5, 4, 3, 2, 1,
          ],
          values: [
            "ჵ",
            "ჰ",
            "ჯ",
            "ჴ",
            "ხ",
            "ჭ",
            "წ",
            "ძ",
            "ც",
            "ჩ",
            "შ",
            "ყ",
            "ღ",
            "ქ",
            "ფ",
            "ჳ",
            "ტ",
            "ს",
            "რ",
            "ჟ",
            "პ",
            "ო",
            "ჲ",
            "ნ",
            "მ",
            "ლ",
            "კ",
            "ი",
            "თ",
            "ჱ",
            "ზ",
            "ვ",
            "ე",
            "დ",
            "გ",
            "ბ",
            "ა",
          ],
        },
        un = "마이너스",
        Fn = function (A, e, t) {
          var r = t ? ". " : "",
            B = t ? "、" : "",
            n = t ? ", " : "",
            s = t ? " " : "";
          switch (e) {
            case 0:
              return "•" + s;
            case 1:
              return "◦" + s;
            case 2:
              return "◾" + s;
            case 5:
              var o = Qn(A, 48, 57, !0, r);
              return o.length < 4 ? "0" + o : o;
            case 4:
              return cn(A, "〇一二三四五六七八九", B);
            case 6:
              return sn(A, 1, 3999, wn, 3, r).toLowerCase();
            case 7:
              return sn(A, 1, 3999, wn, 3, r);
            case 8:
              return Qn(A, 945, 969, !1, r);
            case 9:
              return Qn(A, 97, 122, !1, r);
            case 10:
              return Qn(A, 65, 90, !1, r);
            case 11:
              return Qn(A, 1632, 1641, !0, r);
            case 12:
            case 49:
              return sn(A, 1, 9999, Un, 3, r);
            case 35:
              return sn(A, 1, 9999, Un, 3, r).toLowerCase();
            case 13:
              return Qn(A, 2534, 2543, !0, r);
            case 14:
            case 30:
              return Qn(A, 6112, 6121, !0, r);
            case 15:
              return cn(A, "子丑寅卯辰巳午未申酉戌亥", B);
            case 16:
              return cn(A, "甲乙丙丁戊己庚辛壬癸", B);
            case 17:
            case 48:
              return an(A, "零一二三四五六七八九", "十百千萬", "負", B, 14);
            case 47:
              return an(A, "零壹貳參肆伍陸柒捌玖", "拾佰仟萬", "負", B, 15);
            case 42:
              return an(A, "零一二三四五六七八九", "十百千萬", "负", B, 14);
            case 41:
              return an(A, "零壹贰叁肆伍陆柒捌玖", "拾佰仟萬", "负", B, 15);
            case 26:
              return an(
                A,
                "〇一二三四五六七八九",
                "十百千万",
                "マイナス",
                B,
                0,
              );
            case 25:
              return an(
                A,
                "零壱弐参四伍六七八九",
                "拾百千万",
                "マイナス",
                B,
                7,
              );
            case 31:
              return an(A, "영일이삼사오육칠팔구", "십백천만", un, n, 7);
            case 33:
              return an(A, "零一二三四五六七八九", "十百千萬", un, n, 0);
            case 32:
              return an(A, "零壹貳參四五六七八九", "拾百千", un, n, 7);
            case 18:
              return Qn(A, 2406, 2415, !0, r);
            case 20:
              return sn(A, 1, 19999, Cn, 3, r);
            case 21:
              return Qn(A, 2790, 2799, !0, r);
            case 22:
              return Qn(A, 2662, 2671, !0, r);
            case 22:
              return sn(A, 1, 10999, ln, 3, r);
            case 23:
              return cn(
                A,
                "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわゐゑをん",
              );
            case 24:
              return cn(
                A,
                "いろはにほへとちりぬるをわかよたれそつねならむうゐのおくやまけふこえてあさきゆめみしゑひもせす",
              );
            case 27:
              return Qn(A, 3302, 3311, !0, r);
            case 28:
              return cn(
                A,
                "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヰヱヲン",
                B,
              );
            case 29:
              return cn(
                A,
                "イロハニホヘトチリヌルヲワカヨタレソツネナラムウヰノオクヤマケフコエテアサキユメミシヱヒモセス",
                B,
              );
            case 34:
              return Qn(A, 3792, 3801, !0, r);
            case 37:
              return Qn(A, 6160, 6169, !0, r);
            case 38:
              return Qn(A, 4160, 4169, !0, r);
            case 39:
              return Qn(A, 2918, 2927, !0, r);
            case 40:
              return Qn(A, 1776, 1785, !0, r);
            case 43:
              return Qn(A, 3046, 3055, !0, r);
            case 44:
              return Qn(A, 3174, 3183, !0, r);
            case 45:
              return Qn(A, 3664, 3673, !0, r);
            case 46:
              return Qn(A, 3872, 3881, !0, r);
            default:
              return Qn(A, 48, 57, !0, r);
          }
        },
        hn = "data-html2canvas-ignore",
        dn =
          ((fn.prototype.toIFrame = function (A, r) {
            var e = this,
              B = pn(A, r);
            if (!B.contentWindow)
              return Promise.reject("Unable to find iframe window");
            var t = A.defaultView.pageXOffset,
              n = A.defaultView.pageYOffset,
              s = B.contentWindow,
              o = s.document,
              A = In(B).then(function () {
                return a(e, void 0, void 0, function () {
                  var e, t;
                  return H(this, function (A) {
                    switch (A.label) {
                      case 0:
                        return (
                          this.scrolledElements.forEach(bn),
                          s &&
                            (s.scrollTo(r.left, r.top),
                            !/(iPad|iPhone|iPod)/g.test(navigator.userAgent) ||
                              (s.scrollY === r.top && s.scrollX === r.left) ||
                              (this.context.logger.warn(
                                "Unable to restore scroll position for cloned document",
                              ),
                              (this.context.windowBounds =
                                this.context.windowBounds.add(
                                  s.scrollX - r.left,
                                  s.scrollY - r.top,
                                  0,
                                  0,
                                )))),
                          (e = this.options.onclone),
                          void 0 === (t = this.clonedReferenceElement)
                            ? [
                                2,
                                Promise.reject(
                                  "Error finding the " +
                                    this.referenceElement.nodeName +
                                    " in the cloned document",
                                ),
                              ]
                            : o.fonts && o.fonts.ready
                              ? [4, o.fonts.ready]
                              : [3, 2]
                        );
                      case 1:
                        A.sent(), (A.label = 2);
                      case 2:
                        return /(AppleWebKit)/g.test(navigator.userAgent)
                          ? [4, En(o)]
                          : [3, 4];
                      case 3:
                        A.sent(), (A.label = 4);
                      case 4:
                        return "function" == typeof e
                          ? [
                              2,
                              Promise.resolve()
                                .then(function () {
                                  return e(o, t);
                                })
                                .then(function () {
                                  return B;
                                }),
                            ]
                          : [2, B];
                    }
                  });
                });
              });
            return (
              o.open(),
              o.write(mn(document.doctype) + "<html></html>"),
              Ln(this.referenceElement.ownerDocument, t, n),
              o.replaceChild(
                o.adoptNode(this.documentElement),
                o.documentElement,
              ),
              o.close(),
              A
            );
          }),
          (fn.prototype.createElementClone = function (A) {
            if ((Cr(A, 2), zB(A))) return this.createCanvasClone(A);
            if (MB(A)) return this.createVideoClone(A);
            if (SB(A)) return this.createStyleClone(A);
            var e = A.cloneNode(!1);
            return (
              $B(e) &&
                ($B(A) &&
                  A.currentSrc &&
                  A.currentSrc !== A.src &&
                  ((e.src = A.currentSrc), (e.srcset = "")),
                "lazy" === e.loading && (e.loading = "eager")),
              TB(e) ? this.createCustomElementClone(e) : e
            );
          }),
          (fn.prototype.createCustomElementClone = function (A) {
            var e = document.createElement("html2canvascustomelement");
            return Kn(A.style, e), e;
          }),
          (fn.prototype.createStyleClone = function (A) {
            try {
              var e = A.sheet;
              if (e && e.cssRules) {
                var t = [].slice.call(e.cssRules, 0).reduce(function (A, e) {
                    return e && "string" == typeof e.cssText
                      ? A + e.cssText
                      : A;
                  }, ""),
                  r = A.cloneNode(!1);
                return (r.textContent = t), r;
              }
            } catch (A) {
              if (
                (this.context.logger.error(
                  "Unable to access cssRules property",
                  A,
                ),
                "SecurityError" !== A.name)
              )
                throw A;
            }
            return A.cloneNode(!1);
          }),
          (fn.prototype.createCanvasClone = function (e) {
            var A;
            if (this.options.inlineImages && e.ownerDocument) {
              var t = e.ownerDocument.createElement("img");
              try {
                return (t.src = e.toDataURL()), t;
              } catch (A) {
                this.context.logger.info(
                  "Unable to inline canvas contents, canvas is tainted",
                  e,
                );
              }
            }
            t = e.cloneNode(!1);
            try {
              (t.width = e.width), (t.height = e.height);
              var r,
                B,
                n = e.getContext("2d"),
                s = t.getContext("2d");
              return (
                s &&
                  (!this.options.allowTaint && n
                    ? s.putImageData(
                        n.getImageData(0, 0, e.width, e.height),
                        0,
                        0,
                      )
                    : (!(r =
                        null !== (A = e.getContext("webgl2")) && void 0 !== A
                          ? A
                          : e.getContext("webgl")) ||
                        (!1 ===
                          (null == (B = r.getContextAttributes())
                            ? void 0
                            : B.preserveDrawingBuffer) &&
                          this.context.logger.warn(
                            "Unable to clone WebGL context as it has preserveDrawingBuffer=false",
                            e,
                          )),
                      s.drawImage(e, 0, 0))),
                t
              );
            } catch (A) {
              this.context.logger.info(
                "Unable to clone canvas as it is tainted",
                e,
              );
            }
            return t;
          }),
          (fn.prototype.createVideoClone = function (e) {
            var A = e.ownerDocument.createElement("canvas");
            (A.width = e.offsetWidth), (A.height = e.offsetHeight);
            var t = A.getContext("2d");
            try {
              return (
                t &&
                  (t.drawImage(e, 0, 0, A.width, A.height),
                  this.options.allowTaint ||
                    t.getImageData(0, 0, A.width, A.height)),
                A
              );
            } catch (A) {
              this.context.logger.info(
                "Unable to clone video as it is tainted",
                e,
              );
            }
            A = e.ownerDocument.createElement("canvas");
            return (A.width = e.offsetWidth), (A.height = e.offsetHeight), A;
          }),
          (fn.prototype.appendChildNode = function (A, e, t) {
            (XB(e) &&
              ("SCRIPT" === e.tagName ||
                e.hasAttribute(hn) ||
                ("function" == typeof this.options.ignoreElements &&
                  this.options.ignoreElements(e)))) ||
              (this.options.copyStyles && XB(e) && SB(e)) ||
              A.appendChild(this.cloneNode(e, t));
          }),
          (fn.prototype.cloneChildNodes = function (A, e, t) {
            for (
              var r, B = this, n = (A.shadowRoot || A).firstChild;
              n;
              n = n.nextSibling
            )
              XB(n) && rn(n) && "function" == typeof n.assignedNodes
                ? (r = n.assignedNodes()).length &&
                  r.forEach(function (A) {
                    return B.appendChildNode(e, A, t);
                  })
                : this.appendChildNode(e, n, t);
          }),
          (fn.prototype.cloneNode = function (A, e) {
            if (PB(A)) return document.createTextNode(A.data);
            if (!A.ownerDocument) return A.cloneNode(!1);
            var t = A.ownerDocument.defaultView;
            if (t && XB(A) && (JB(A) || YB(A))) {
              var r = this.createElementClone(A);
              r.style.transitionProperty = "none";
              var B = t.getComputedStyle(A),
                n = t.getComputedStyle(A, ":before"),
                s = t.getComputedStyle(A, ":after");
              this.referenceElement === A &&
                JB(r) &&
                (this.clonedReferenceElement = r),
                jB(r) && Mn(r);
              (t = this.counters.parse(new Ur(this.context, B))),
                (n = this.resolvePseudoContent(A, r, n, gn.BEFORE));
              TB(A) && (e = !0),
                MB(A) || this.cloneChildNodes(A, r, e),
                n && r.insertBefore(n, r.firstChild);
              s = this.resolvePseudoContent(A, r, s, gn.AFTER);
              return (
                s && r.appendChild(s),
                this.counters.pop(t),
                ((B && (this.options.copyStyles || YB(A)) && !An(A)) || e) &&
                  Kn(B, r),
                (0 === A.scrollTop && 0 === A.scrollLeft) ||
                  this.scrolledElements.push([r, A.scrollLeft, A.scrollTop]),
                (en(A) || tn(A)) && (en(r) || tn(r)) && (r.value = A.value),
                r
              );
            }
            return A.cloneNode(!1);
          }),
          (fn.prototype.resolvePseudoContent = function (o, A, e, t) {
            var i = this;
            if (e) {
              var r = e.content,
                Q = A.ownerDocument;
              if (
                Q &&
                r &&
                "none" !== r &&
                "-moz-alt-content" !== r &&
                "none" !== e.display
              ) {
                this.counters.parse(new Ur(this.context, e));
                var c = new wr(this.context, e),
                  a = Q.createElement("html2canvaspseudoelement");
                Kn(e, a),
                  c.content.forEach(function (A) {
                    if (0 === A.type) a.appendChild(Q.createTextNode(A.value));
                    else if (22 === A.type) {
                      var e = Q.createElement("img");
                      (e.src = A.value),
                        (e.style.opacity = "1"),
                        a.appendChild(e);
                    } else if (18 === A.type) {
                      var t, r, B, n, s;
                      "attr" === A.name
                        ? (e = A.values.filter(_A)).length &&
                          a.appendChild(
                            Q.createTextNode(o.getAttribute(e[0].value) || ""),
                          )
                        : "counter" === A.name
                          ? ((B = (r = A.values.filter($A))[0]),
                            (r = r[1]),
                            B &&
                              _A(B) &&
                              ((t = i.counters.getCounterValue(B.value)),
                              (s =
                                r && _A(r) ? pt.parse(i.context, r.value) : 3),
                              a.appendChild(Q.createTextNode(Fn(t, s, !1)))))
                          : "counters" === A.name &&
                            ((B = (t = A.values.filter($A))[0]),
                            (s = t[1]),
                            (r = t[2]),
                            B &&
                              _A(B) &&
                              ((B = i.counters.getCounterValues(B.value)),
                              (n =
                                r && _A(r) ? pt.parse(i.context, r.value) : 3),
                              (s = s && 0 === s.type ? s.value : ""),
                              (s = B.map(function (A) {
                                return Fn(A, n, !1);
                              }).join(s)),
                              a.appendChild(Q.createTextNode(s))));
                    } else if (20 === A.type)
                      switch (A.value) {
                        case "open-quote":
                          a.appendChild(
                            Q.createTextNode(Xt(c.quotes, i.quoteDepth++, !0)),
                          );
                          break;
                        case "close-quote":
                          a.appendChild(
                            Q.createTextNode(Xt(c.quotes, --i.quoteDepth, !1)),
                          );
                          break;
                        default:
                          a.appendChild(Q.createTextNode(A.value));
                      }
                  }),
                  (a.className = Dn + " " + vn);
                t = t === gn.BEFORE ? " " + Dn : " " + vn;
                return (
                  YB(A) ? (A.className.baseValue += t) : (A.className += t), a
                );
              }
            }
          }),
          (fn.destroy = function (A) {
            return !!A.parentNode && (A.parentNode.removeChild(A), !0);
          }),
          fn);
      function fn(A, e, t) {
        if (
          ((this.context = A),
          (this.options = t),
          (this.scrolledElements = []),
          (this.referenceElement = e),
          (this.counters = new Bn()),
          (this.quoteDepth = 0),
          !e.ownerDocument)
        )
          throw new Error("Cloned element does not have an owner document");
        this.documentElement = this.cloneNode(
          e.ownerDocument.documentElement,
          !1,
        );
      }
      ((he = gn = gn || {})[(he.BEFORE = 0)] = "BEFORE"),
        (he[(he.AFTER = 1)] = "AFTER");
      function Hn(e) {
        return new Promise(function (A) {
          !e.complete && e.src ? ((e.onload = A), (e.onerror = A)) : A();
        });
      }
      var pn = function (A, e) {
          var t = A.createElement("iframe");
          return (
            (t.className = "html2canvas-container"),
            (t.style.visibility = "hidden"),
            (t.style.position = "fixed"),
            (t.style.left = "-10000px"),
            (t.style.top = "0px"),
            (t.style.border = "0"),
            (t.width = e.width.toString()),
            (t.height = e.height.toString()),
            (t.scrolling = "no"),
            t.setAttribute(hn, "true"),
            A.body.appendChild(t),
            t
          );
        },
        En = function (A) {
          return Promise.all([].slice.call(A.images, 0).map(Hn));
        },
        In = function (B) {
          return new Promise(function (e, A) {
            var t = B.contentWindow;
            if (!t) return A("No window assigned for iframe");
            var r = t.document;
            t.onload = B.onload = function () {
              t.onload = B.onload = null;
              var A = setInterval(function () {
                0 < r.body.childNodes.length &&
                  "complete" === r.readyState &&
                  (clearInterval(A), e(B));
              }, 50);
            };
          });
        },
        yn = ["all", "d", "content"],
        Kn = function (A, e) {
          for (var t = A.length - 1; 0 <= t; t--) {
            var r = A.item(t);
            -1 === yn.indexOf(r) &&
              e.style.setProperty(r, A.getPropertyValue(r));
          }
          return e;
        },
        mn = function (A) {
          var e = "";
          return (
            A &&
              ((e += "<!DOCTYPE "),
              A.name && (e += A.name),
              A.internalSubset && (e += A.internalSubset),
              A.publicId && (e += '"' + A.publicId + '"'),
              A.systemId && (e += '"' + A.systemId + '"'),
              (e += ">")),
            e
          );
        },
        Ln = function (A, e, t) {
          A &&
            A.defaultView &&
            (e !== A.defaultView.pageXOffset ||
              t !== A.defaultView.pageYOffset) &&
            A.defaultView.scrollTo(e, t);
        },
        bn = function (A) {
          var e = A[0],
            t = A[1],
            A = A[2];
          (e.scrollLeft = t), (e.scrollTop = A);
        },
        Dn = "___html2canvas___pseudoelement_before",
        vn = "___html2canvas___pseudoelement_after",
        xn = '{\n    content: "" !important;\n    display: none !important;\n}',
        Mn = function (A) {
          Sn(
            A,
            "." + Dn + ":before" + xn + "\n         ." + vn + ":after" + xn,
          );
        },
        Sn = function (A, e) {
          var t = A.ownerDocument;
          t &&
            (((t = t.createElement("style")).textContent = e),
            A.appendChild(t));
        },
        Tn =
          ((Gn.getOrigin = function (A) {
            var e = Gn._link;
            return e
              ? ((e.href = A),
                (e.href = e.href),
                e.protocol + e.hostname + e.port)
              : "about:blank";
          }),
          (Gn.isSameOrigin = function (A) {
            return Gn.getOrigin(A) === Gn._origin;
          }),
          (Gn.setContext = function (A) {
            (Gn._link = A.document.createElement("a")),
              (Gn._origin = Gn.getOrigin(A.location.href));
          }),
          (Gn._origin = "about:blank"),
          Gn);
      function Gn() {}
      var On =
        ((Vn.prototype.addImage = function (A) {
          var e = Promise.resolve();
          return (
            this.has(A) ||
              ((Yn(A) || Pn(A)) &&
                (this._cache[A] = this.loadImage(A)).catch(function () {})),
            e
          );
        }),
        (Vn.prototype.match = function (A) {
          return this._cache[A];
        }),
        (Vn.prototype.loadImage = function (s) {
          return a(this, void 0, void 0, function () {
            var e,
              r,
              t,
              B,
              n = this;
            return H(this, function (A) {
              switch (A.label) {
                case 0:
                  return ((e = Tn.isSameOrigin(s)),
                  (r =
                    !Xn(s) &&
                    !0 === this._options.useCORS &&
                    Xr.SUPPORT_CORS_IMAGES &&
                    !e),
                  (t =
                    !Xn(s) &&
                    !e &&
                    !Yn(s) &&
                    "string" == typeof this._options.proxy &&
                    Xr.SUPPORT_CORS_XHR &&
                    !r),
                  e ||
                    !1 !== this._options.allowTaint ||
                    Xn(s) ||
                    Yn(s) ||
                    t ||
                    r)
                    ? ((B = s), t ? [4, this.proxy(B)] : [3, 2])
                    : [2];
                case 1:
                  (B = A.sent()), (A.label = 2);
                case 2:
                  return (
                    this.context.logger.debug(
                      "Added image " + s.substring(0, 256),
                    ),
                    [
                      4,
                      new Promise(function (A, e) {
                        var t = new Image();
                        (t.onload = function () {
                          return A(t);
                        }),
                          (t.onerror = e),
                          (Jn(B) || r) && (t.crossOrigin = "anonymous"),
                          (t.src = B),
                          !0 === t.complete &&
                            setTimeout(function () {
                              return A(t);
                            }, 500),
                          0 < n._options.imageTimeout &&
                            setTimeout(function () {
                              return e(
                                "Timed out (" +
                                  n._options.imageTimeout +
                                  "ms) loading image",
                              );
                            }, n._options.imageTimeout);
                      }),
                    ]
                  );
                case 3:
                  return [2, A.sent()];
              }
            });
          });
        }),
        (Vn.prototype.has = function (A) {
          return void 0 !== this._cache[A];
        }),
        (Vn.prototype.keys = function () {
          return Promise.resolve(Object.keys(this._cache));
        }),
        (Vn.prototype.proxy = function (s) {
          var o = this,
            i = this._options.proxy;
          if (!i) throw new Error("No proxy defined");
          var Q = s.substring(0, 256);
          return new Promise(function (e, t) {
            var r = Xr.SUPPORT_RESPONSE_TYPE ? "blob" : "text",
              B = new XMLHttpRequest();
            (B.onload = function () {
              var A;
              200 === B.status
                ? "text" == r
                  ? e(B.response)
                  : ((A = new FileReader()).addEventListener(
                      "load",
                      function () {
                        return e(A.result);
                      },
                      !1,
                    ),
                    A.addEventListener(
                      "error",
                      function (A) {
                        return t(A);
                      },
                      !1,
                    ),
                    A.readAsDataURL(B.response))
                : t(
                    "Failed to proxy resource " +
                      Q +
                      " with status code " +
                      B.status,
                  );
            }),
              (B.onerror = t);
            var A,
              n = -1 < i.indexOf("?") ? "&" : "?";
            B.open(
              "GET",
              i + n + "url=" + encodeURIComponent(s) + "&responseType=" + r,
            ),
              "text" != r &&
                B instanceof XMLHttpRequest &&
                (B.responseType = r),
              o._options.imageTimeout &&
                ((A = o._options.imageTimeout),
                (B.timeout = A),
                (B.ontimeout = function () {
                  return t("Timed out (" + A + "ms) proxying " + Q);
                })),
              B.send();
          });
        }),
        Vn);
      function Vn(A, e) {
        (this.context = A), (this._options = e), (this._cache = {});
      }
      var kn = /^data:image\/svg\+xml/i,
        Rn = /^data:image\/.*;base64,/i,
        Nn = /^data:image\/.*/i,
        Pn = function (A) {
          return Xr.SUPPORT_SVG_DRAWING || !Wn(A);
        },
        Xn = function (A) {
          return Nn.test(A);
        },
        Jn = function (A) {
          return Rn.test(A);
        },
        Yn = function (A) {
          return "blob" === A.substr(0, 4);
        },
        Wn = function (A) {
          return "svg" === A.substr(-3).toLowerCase() || kn.test(A);
        },
        Zn =
          ((_n.prototype.add = function (A, e) {
            return new _n(this.x + A, this.y + e);
          }),
          _n);
      function _n(A, e) {
        (this.type = 0), (this.x = A), (this.y = e);
      }
      function qn(A, e, t) {
        return new Zn(A.x + (e.x - A.x) * t, A.y + (e.y - A.y) * t);
      }
      var jn =
        ((zn.prototype.subdivide = function (A, e) {
          var t = qn(this.start, this.startControl, A),
            r = qn(this.startControl, this.endControl, A),
            B = qn(this.endControl, this.end, A),
            n = qn(t, r, A),
            r = qn(r, B, A),
            A = qn(n, r, A);
          return e ? new zn(this.start, t, n, A) : new zn(A, r, B, this.end);
        }),
        (zn.prototype.add = function (A, e) {
          return new zn(
            this.start.add(A, e),
            this.startControl.add(A, e),
            this.endControl.add(A, e),
            this.end.add(A, e),
          );
        }),
        (zn.prototype.reverse = function () {
          return new zn(
            this.end,
            this.endControl,
            this.startControl,
            this.start,
          );
        }),
        zn);
      function zn(A, e, t, r) {
        (this.type = 1),
          (this.start = A),
          (this.startControl = e),
          (this.endControl = t),
          (this.end = r);
      }
      function $n(A) {
        return 1 === A.type;
      }
      var As,
        es = function (A) {
          var e = A.styles,
            t = A.bounds,
            r = (C = Be(e.borderTopLeftRadius, t.width, t.height))[0],
            B = C[1],
            n = (u = Be(e.borderTopRightRadius, t.width, t.height))[0],
            s = u[1],
            o = (F = Be(e.borderBottomRightRadius, t.width, t.height))[0],
            i = F[1],
            Q = (h = Be(e.borderBottomLeftRadius, t.width, t.height))[0],
            c = h[1];
          (d = []).push((r + n) / t.width),
            d.push((Q + o) / t.width),
            d.push((B + c) / t.height),
            d.push((s + i) / t.height),
            1 < (f = Math.max.apply(Math, d)) &&
              ((r /= f),
              (B /= f),
              (n /= f),
              (s /= f),
              (o /= f),
              (i /= f),
              (Q /= f),
              (c /= f));
          var a = t.width - n,
            g = t.height - i,
            w = t.width - o,
            U = t.height - c,
            l = e.borderTopWidth,
            C = e.borderRightWidth,
            u = e.borderBottomWidth,
            F = e.borderLeftWidth,
            h = Ue(e.paddingTop, A.bounds.width),
            d = Ue(e.paddingRight, A.bounds.width),
            f = Ue(e.paddingBottom, A.bounds.width),
            A = Ue(e.paddingLeft, A.bounds.width);
          (this.topLeftBorderDoubleOuterBox =
            0 < r || 0 < B
              ? ss(
                  t.left + F / 3,
                  t.top + l / 3,
                  r - F / 3,
                  B - l / 3,
                  As.TOP_LEFT,
                )
              : new Zn(t.left + F / 3, t.top + l / 3)),
            (this.topRightBorderDoubleOuterBox =
              0 < r || 0 < B
                ? ss(
                    t.left + a,
                    t.top + l / 3,
                    n - C / 3,
                    s - l / 3,
                    As.TOP_RIGHT,
                  )
                : new Zn(t.left + t.width - C / 3, t.top + l / 3)),
            (this.bottomRightBorderDoubleOuterBox =
              0 < o || 0 < i
                ? ss(
                    t.left + w,
                    t.top + g,
                    o - C / 3,
                    i - u / 3,
                    As.BOTTOM_RIGHT,
                  )
                : new Zn(t.left + t.width - C / 3, t.top + t.height - u / 3)),
            (this.bottomLeftBorderDoubleOuterBox =
              0 < Q || 0 < c
                ? ss(
                    t.left + F / 3,
                    t.top + U,
                    Q - F / 3,
                    c - u / 3,
                    As.BOTTOM_LEFT,
                  )
                : new Zn(t.left + F / 3, t.top + t.height - u / 3)),
            (this.topLeftBorderDoubleInnerBox =
              0 < r || 0 < B
                ? ss(
                    t.left + (2 * F) / 3,
                    t.top + (2 * l) / 3,
                    r - (2 * F) / 3,
                    B - (2 * l) / 3,
                    As.TOP_LEFT,
                  )
                : new Zn(t.left + (2 * F) / 3, t.top + (2 * l) / 3)),
            (this.topRightBorderDoubleInnerBox =
              0 < r || 0 < B
                ? ss(
                    t.left + a,
                    t.top + (2 * l) / 3,
                    n - (2 * C) / 3,
                    s - (2 * l) / 3,
                    As.TOP_RIGHT,
                  )
                : new Zn(t.left + t.width - (2 * C) / 3, t.top + (2 * l) / 3)),
            (this.bottomRightBorderDoubleInnerBox =
              0 < o || 0 < i
                ? ss(
                    t.left + w,
                    t.top + g,
                    o - (2 * C) / 3,
                    i - (2 * u) / 3,
                    As.BOTTOM_RIGHT,
                  )
                : new Zn(
                    t.left + t.width - (2 * C) / 3,
                    t.top + t.height - (2 * u) / 3,
                  )),
            (this.bottomLeftBorderDoubleInnerBox =
              0 < Q || 0 < c
                ? ss(
                    t.left + (2 * F) / 3,
                    t.top + U,
                    Q - (2 * F) / 3,
                    c - (2 * u) / 3,
                    As.BOTTOM_LEFT,
                  )
                : new Zn(t.left + (2 * F) / 3, t.top + t.height - (2 * u) / 3)),
            (this.topLeftBorderStroke =
              0 < r || 0 < B
                ? ss(
                    t.left + F / 2,
                    t.top + l / 2,
                    r - F / 2,
                    B - l / 2,
                    As.TOP_LEFT,
                  )
                : new Zn(t.left + F / 2, t.top + l / 2)),
            (this.topRightBorderStroke =
              0 < r || 0 < B
                ? ss(
                    t.left + a,
                    t.top + l / 2,
                    n - C / 2,
                    s - l / 2,
                    As.TOP_RIGHT,
                  )
                : new Zn(t.left + t.width - C / 2, t.top + l / 2)),
            (this.bottomRightBorderStroke =
              0 < o || 0 < i
                ? ss(
                    t.left + w,
                    t.top + g,
                    o - C / 2,
                    i - u / 2,
                    As.BOTTOM_RIGHT,
                  )
                : new Zn(t.left + t.width - C / 2, t.top + t.height - u / 2)),
            (this.bottomLeftBorderStroke =
              0 < Q || 0 < c
                ? ss(
                    t.left + F / 2,
                    t.top + U,
                    Q - F / 2,
                    c - u / 2,
                    As.BOTTOM_LEFT,
                  )
                : new Zn(t.left + F / 2, t.top + t.height - u / 2)),
            (this.topLeftBorderBox =
              0 < r || 0 < B
                ? ss(t.left, t.top, r, B, As.TOP_LEFT)
                : new Zn(t.left, t.top)),
            (this.topRightBorderBox =
              0 < n || 0 < s
                ? ss(t.left + a, t.top, n, s, As.TOP_RIGHT)
                : new Zn(t.left + t.width, t.top)),
            (this.bottomRightBorderBox =
              0 < o || 0 < i
                ? ss(t.left + w, t.top + g, o, i, As.BOTTOM_RIGHT)
                : new Zn(t.left + t.width, t.top + t.height)),
            (this.bottomLeftBorderBox =
              0 < Q || 0 < c
                ? ss(t.left, t.top + U, Q, c, As.BOTTOM_LEFT)
                : new Zn(t.left, t.top + t.height)),
            (this.topLeftPaddingBox =
              0 < r || 0 < B
                ? ss(
                    t.left + F,
                    t.top + l,
                    Math.max(0, r - F),
                    Math.max(0, B - l),
                    As.TOP_LEFT,
                  )
                : new Zn(t.left + F, t.top + l)),
            (this.topRightPaddingBox =
              0 < n || 0 < s
                ? ss(
                    t.left + Math.min(a, t.width - C),
                    t.top + l,
                    a > t.width + C ? 0 : Math.max(0, n - C),
                    Math.max(0, s - l),
                    As.TOP_RIGHT,
                  )
                : new Zn(t.left + t.width - C, t.top + l)),
            (this.bottomRightPaddingBox =
              0 < o || 0 < i
                ? ss(
                    t.left + Math.min(w, t.width - F),
                    t.top + Math.min(g, t.height - u),
                    Math.max(0, o - C),
                    Math.max(0, i - u),
                    As.BOTTOM_RIGHT,
                  )
                : new Zn(t.left + t.width - C, t.top + t.height - u)),
            (this.bottomLeftPaddingBox =
              0 < Q || 0 < c
                ? ss(
                    t.left + F,
                    t.top + Math.min(U, t.height - u),
                    Math.max(0, Q - F),
                    Math.max(0, c - u),
                    As.BOTTOM_LEFT,
                  )
                : new Zn(t.left + F, t.top + t.height - u)),
            (this.topLeftContentBox =
              0 < r || 0 < B
                ? ss(
                    t.left + F + A,
                    t.top + l + h,
                    Math.max(0, r - (F + A)),
                    Math.max(0, B - (l + h)),
                    As.TOP_LEFT,
                  )
                : new Zn(t.left + F + A, t.top + l + h)),
            (this.topRightContentBox =
              0 < n || 0 < s
                ? ss(
                    t.left + Math.min(a, t.width + F + A),
                    t.top + l + h,
                    a > t.width + F + A ? 0 : n - F + A,
                    s - (l + h),
                    As.TOP_RIGHT,
                  )
                : new Zn(t.left + t.width - (C + d), t.top + l + h)),
            (this.bottomRightContentBox =
              0 < o || 0 < i
                ? ss(
                    t.left + Math.min(w, t.width - (F + A)),
                    t.top + Math.min(g, t.height + l + h),
                    Math.max(0, o - (C + d)),
                    i - (u + f),
                    As.BOTTOM_RIGHT,
                  )
                : new Zn(
                    t.left + t.width - (C + d),
                    t.top + t.height - (u + f),
                  )),
            (this.bottomLeftContentBox =
              0 < Q || 0 < c
                ? ss(
                    t.left + F + A,
                    t.top + U,
                    Math.max(0, Q - (F + A)),
                    c - (u + f),
                    As.BOTTOM_LEFT,
                  )
                : new Zn(t.left + F + A, t.top + t.height - (u + f)));
        };
      ((he = As = As || {})[(he.TOP_LEFT = 0)] = "TOP_LEFT"),
        (he[(he.TOP_RIGHT = 1)] = "TOP_RIGHT"),
        (he[(he.BOTTOM_RIGHT = 2)] = "BOTTOM_RIGHT"),
        (he[(he.BOTTOM_LEFT = 3)] = "BOTTOM_LEFT");
      function ts(A) {
        return [
          A.topLeftBorderBox,
          A.topRightBorderBox,
          A.bottomRightBorderBox,
          A.bottomLeftBorderBox,
        ];
      }
      function rs(A) {
        return [
          A.topLeftPaddingBox,
          A.topRightPaddingBox,
          A.bottomRightPaddingBox,
          A.bottomLeftPaddingBox,
        ];
      }
      function Bs(A) {
        return 1 === A.type;
      }
      function ns(A, t) {
        return (
          A.length === t.length &&
          A.some(function (A, e) {
            return A === t[e];
          })
        );
      }
      var ss = function (A, e, t, r, B) {
          var n = ((Math.sqrt(2) - 1) / 3) * 4,
            s = t * n,
            o = r * n,
            i = A + t,
            Q = e + r;
          switch (B) {
            case As.TOP_LEFT:
              return new jn(
                new Zn(A, Q),
                new Zn(A, Q - o),
                new Zn(i - s, e),
                new Zn(i, e),
              );
            case As.TOP_RIGHT:
              return new jn(
                new Zn(A, e),
                new Zn(A + s, e),
                new Zn(i, Q - o),
                new Zn(i, Q),
              );
            case As.BOTTOM_RIGHT:
              return new jn(
                new Zn(i, e),
                new Zn(i, e + o),
                new Zn(A + s, Q),
                new Zn(A, Q),
              );
            default:
              As.BOTTOM_LEFT;
              return new jn(
                new Zn(i, Q),
                new Zn(i - s, Q),
                new Zn(A, e + o),
                new Zn(A, e),
              );
          }
        },
        os = function (A, e, t) {
          (this.offsetX = A),
            (this.offsetY = e),
            (this.matrix = t),
            (this.type = 0),
            (this.target = 6);
        },
        is = function (A, e) {
          (this.path = A), (this.target = e), (this.type = 1);
        },
        Qs = function (A) {
          (this.opacity = A), (this.type = 2), (this.target = 6);
        },
        cs = function (A) {
          (this.element = A),
            (this.inlineLevel = []),
            (this.nonInlineLevel = []),
            (this.negativeZIndex = []),
            (this.zeroOrAutoZIndexOrTransformedOrOpacity = []),
            (this.positiveZIndex = []),
            (this.nonPositionedFloats = []),
            (this.nonPositionedInlineLevel = []);
        },
        as =
          ((gs.prototype.getEffects = function (e) {
            for (
              var A = -1 === [2, 3].indexOf(this.container.styles.position),
                t = this.parent,
                r = this.effects.slice(0);
              t;

            ) {
              var B,
                n,
                s = t.effects.filter(function (A) {
                  return !Bs(A);
                });
              A || 0 !== t.container.styles.position || !t.parent
                ? (r.unshift.apply(r, s),
                  (A = -1 === [2, 3].indexOf(t.container.styles.position)),
                  0 !== t.container.styles.overflowX &&
                    ((B = ts(t.curves)),
                    (n = rs(t.curves)),
                    ns(B, n) || r.unshift(new is(n, 6))))
                : r.unshift.apply(r, s),
                (t = t.parent);
            }
            return r.filter(function (A) {
              return Pt(A.target, e);
            });
          }),
          gs);
      function gs(A, e) {
        var t, r;
        (this.container = A),
          (this.parent = e),
          (this.effects = []),
          (this.curves = new es(this.container)),
          this.container.styles.opacity < 1 &&
            this.effects.push(new Qs(this.container.styles.opacity)),
          null !== this.container.styles.transform &&
            ((e =
              this.container.bounds.left +
              this.container.styles.transformOrigin[0].number),
            (t =
              this.container.bounds.top +
              this.container.styles.transformOrigin[1].number),
            (r = this.container.styles.transform),
            this.effects.push(new os(e, t, r))),
          0 !== this.container.styles.overflowX &&
            ((t = ts(this.curves)),
            (r = rs(this.curves)),
            ns(t, r)
              ? this.effects.push(new is(t, 6))
              : (this.effects.push(new is(t, 2)),
                this.effects.push(new is(r, 4))));
      }
      function ws(A, e) {
        switch (e) {
          case 0:
            return Hs(
              A.topLeftBorderBox,
              A.topLeftPaddingBox,
              A.topRightBorderBox,
              A.topRightPaddingBox,
            );
          case 1:
            return Hs(
              A.topRightBorderBox,
              A.topRightPaddingBox,
              A.bottomRightBorderBox,
              A.bottomRightPaddingBox,
            );
          case 2:
            return Hs(
              A.bottomRightBorderBox,
              A.bottomRightPaddingBox,
              A.bottomLeftBorderBox,
              A.bottomLeftPaddingBox,
            );
          default:
            return Hs(
              A.bottomLeftBorderBox,
              A.bottomLeftPaddingBox,
              A.topLeftBorderBox,
              A.topLeftPaddingBox,
            );
        }
      }
      function Us(A) {
        var e = A.bounds,
          A = A.styles;
        return e.add(
          A.borderLeftWidth,
          A.borderTopWidth,
          -(A.borderRightWidth + A.borderLeftWidth),
          -(A.borderTopWidth + A.borderBottomWidth),
        );
      }
      function ls(A) {
        var e = A.styles,
          t = A.bounds,
          r = Ue(e.paddingLeft, t.width),
          B = Ue(e.paddingRight, t.width),
          n = Ue(e.paddingTop, t.width),
          A = Ue(e.paddingBottom, t.width);
        return t.add(
          r + e.borderLeftWidth,
          n + e.borderTopWidth,
          -(e.borderRightWidth + e.borderLeftWidth + r + B),
          -(e.borderTopWidth + e.borderBottomWidth + n + A),
        );
      }
      function Cs(A, e, t) {
        var r =
            ((B = Es(A.styles.backgroundOrigin, e)),
            (n = A),
            0 === B ? n.bounds : (2 === B ? ls : Us)(n)),
          B =
            ((s = Es(A.styles.backgroundClip, e)),
            (o = A),
            0 === s ? o.bounds : (2 === s ? ls : Us)(o)),
          n = ps(Es(A.styles.backgroundSize, e), t, r),
          s = n[0],
          o = n[1],
          t = Be(Es(A.styles.backgroundPosition, e), r.width - s, r.height - o);
        return [
          Is(Es(A.styles.backgroundRepeat, e), t, n, r, B),
          Math.round(r.left + t[0]),
          Math.round(r.top + t[1]),
          s,
          o,
        ];
      }
      function us(A) {
        return _A(A) && A.value === Ve.AUTO;
      }
      function Fs(A) {
        return "number" == typeof A;
      }
      var hs = function (Q, c, a, g) {
          Q.container.elements.forEach(function (A) {
            var e = Pt(A.flags, 4),
              t = Pt(A.flags, 2),
              r = new as(A, Q);
            Pt(A.styles.display, 2048) && g.push(r);
            var B,
              n,
              s,
              o,
              i = Pt(A.flags, 8) ? [] : g;
            e || t
              ? ((B = e || A.styles.isPositioned() ? a : c),
                (t = new cs(r)),
                A.styles.isPositioned() ||
                A.styles.opacity < 1 ||
                A.styles.isTransformed()
                  ? (n = A.styles.zIndex.order) < 0
                    ? ((s = 0),
                      B.negativeZIndex.some(function (A, e) {
                        return n > A.element.container.styles.zIndex.order
                          ? ((s = e), !1)
                          : 0 < s;
                      }),
                      B.negativeZIndex.splice(s, 0, t))
                    : 0 < n
                      ? ((o = 0),
                        B.positiveZIndex.some(function (A, e) {
                          return n >= A.element.container.styles.zIndex.order
                            ? ((o = e + 1), !1)
                            : 0 < o;
                        }),
                        B.positiveZIndex.splice(o, 0, t))
                      : B.zeroOrAutoZIndexOrTransformedOrOpacity.push(t)
                  : (A.styles.isFloating()
                      ? B.nonPositionedFloats
                      : B.nonPositionedInlineLevel
                    ).push(t),
                hs(r, t, e ? t : a, i))
              : ((A.styles.isInlineLevel()
                  ? c.inlineLevel
                  : c.nonInlineLevel
                ).push(r),
                hs(r, c, a, i)),
              Pt(A.flags, 8) && ds(A, i);
          });
        },
        ds = function (A, e) {
          for (
            var t = A instanceof UB ? A.start : 1,
              r = A instanceof UB && A.reversed,
              B = 0;
            B < e.length;
            B++
          ) {
            var n = e[B];
            n.container instanceof aB &&
              "number" == typeof n.container.value &&
              0 !== n.container.value &&
              (t = n.container.value),
              (n.listValue = Fn(t, n.container.styles.listStyleType, !0)),
              (t += r ? -1 : 1);
          }
        },
        fs = function (A, e) {
          var t = [];
          return (
            $n(A) ? t.push(A.subdivide(0.5, !1)) : t.push(A),
            $n(e) ? t.push(e.subdivide(0.5, !0)) : t.push(e),
            t
          );
        },
        Hs = function (A, e, t, r) {
          var B = [];
          return (
            $n(A) ? B.push(A.subdivide(0.5, !1)) : B.push(A),
            $n(t) ? B.push(t.subdivide(0.5, !0)) : B.push(t),
            $n(r) ? B.push(r.subdivide(0.5, !0).reverse()) : B.push(r),
            $n(e) ? B.push(e.subdivide(0.5, !1).reverse()) : B.push(e),
            B
          );
        },
        ps = function (A, e, t) {
          var r = e[0],
            B = e[1],
            n = e[2],
            s = A[0],
            o = A[1];
          if (!s) return [0, 0];
          if (te(s) && o && te(o)) return [Ue(s, t.width), Ue(o, t.height)];
          var i = Fs(n);
          if (_A(s) && (s.value === Ve.CONTAIN || s.value === Ve.COVER))
            return Fs(n)
              ? t.width / t.height < n != (s.value === Ve.COVER)
                ? [t.width, t.width / n]
                : [t.height * n, t.height]
              : [t.width, t.height];
          var Q = Fs(r),
            e = Fs(B),
            A = Q || e;
          if (us(s) && (!o || us(o)))
            return Q && e
              ? [r, B]
              : i || A
                ? A && i
                  ? [Q ? r : B * n, e ? B : r / n]
                  : [Q ? r : t.width, e ? B : t.height]
                : [t.width, t.height];
          if (i) {
            var c = 0,
              a = 0;
            return (
              te(s) ? (c = Ue(s, t.width)) : te(o) && (a = Ue(o, t.height)),
              us(s) ? (c = a * n) : (o && !us(o)) || (a = c / n),
              [c, a]
            );
          }
          (c = null), (a = null);
          if (
            (te(s) ? (c = Ue(s, t.width)) : o && te(o) && (a = Ue(o, t.height)),
            null !==
              (c =
                null !==
                  (a =
                    null !== c && (!o || us(o))
                      ? Q && e
                        ? (c / r) * B
                        : t.height
                      : a) && us(s)
                  ? Q && e
                    ? (a / B) * r
                    : t.width
                  : c) && null !== a)
          )
            return [c, a];
          throw new Error("Unable to calculate background-size for element");
        },
        Es = function (A, e) {
          e = A[e];
          return void 0 === e ? A[0] : e;
        },
        Is = function (A, e, t, r, B) {
          var n = e[0],
            s = e[1],
            o = t[0],
            i = t[1];
          switch (A) {
            case 2:
              return [
                new Zn(Math.round(r.left), Math.round(r.top + s)),
                new Zn(Math.round(r.left + r.width), Math.round(r.top + s)),
                new Zn(Math.round(r.left + r.width), Math.round(i + r.top + s)),
                new Zn(Math.round(r.left), Math.round(i + r.top + s)),
              ];
            case 3:
              return [
                new Zn(Math.round(r.left + n), Math.round(r.top)),
                new Zn(Math.round(r.left + n + o), Math.round(r.top)),
                new Zn(
                  Math.round(r.left + n + o),
                  Math.round(r.height + r.top),
                ),
                new Zn(Math.round(r.left + n), Math.round(r.height + r.top)),
              ];
            case 1:
              return [
                new Zn(Math.round(r.left + n), Math.round(r.top + s)),
                new Zn(Math.round(r.left + n + o), Math.round(r.top + s)),
                new Zn(Math.round(r.left + n + o), Math.round(r.top + s + i)),
                new Zn(Math.round(r.left + n), Math.round(r.top + s + i)),
              ];
            default:
              return [
                new Zn(Math.round(B.left), Math.round(B.top)),
                new Zn(Math.round(B.left + B.width), Math.round(B.top)),
                new Zn(
                  Math.round(B.left + B.width),
                  Math.round(B.height + B.top),
                ),
                new Zn(Math.round(B.left), Math.round(B.height + B.top)),
              ];
          }
        },
        ys = "Hidden Text",
        Ks =
          ((ms.prototype.parseMetrics = function (A, e) {
            var t = this._document.createElement("div"),
              r = this._document.createElement("img"),
              B = this._document.createElement("span"),
              n = this._document.body;
            (t.style.visibility = "hidden"),
              (t.style.fontFamily = A),
              (t.style.fontSize = e),
              (t.style.margin = "0"),
              (t.style.padding = "0"),
              (t.style.whiteSpace = "nowrap"),
              n.appendChild(t),
              (r.src =
                "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"),
              (r.width = 1),
              (r.height = 1),
              (r.style.margin = "0"),
              (r.style.padding = "0"),
              (r.style.verticalAlign = "baseline"),
              (B.style.fontFamily = A),
              (B.style.fontSize = e),
              (B.style.margin = "0"),
              (B.style.padding = "0"),
              B.appendChild(this._document.createTextNode(ys)),
              t.appendChild(B),
              t.appendChild(r);
            e = r.offsetTop - B.offsetTop + 2;
            t.removeChild(B),
              t.appendChild(this._document.createTextNode(ys)),
              (t.style.lineHeight = "normal"),
              (r.style.verticalAlign = "super");
            r = r.offsetTop - t.offsetTop + 2;
            return n.removeChild(t), { baseline: e, middle: r };
          }),
          (ms.prototype.getMetrics = function (A, e) {
            var t = A + " " + e;
            return (
              void 0 === this._data[t] &&
                (this._data[t] = this.parseMetrics(A, e)),
              this._data[t]
            );
          }),
          ms);
      function ms(A) {
        (this._data = {}), (this._document = A);
      }
      var Ls,
        he = function (A, e) {
          (this.context = A), (this.options = e);
        },
        bs =
          (A(Ds, (Ls = he)),
          (Ds.prototype.applyEffects = function (A) {
            for (var e = this; this._activeEffects.length; ) this.popEffect();
            A.forEach(function (A) {
              return e.applyEffect(A);
            });
          }),
          (Ds.prototype.applyEffect = function (A) {
            this.ctx.save(),
              2 === A.type && (this.ctx.globalAlpha = A.opacity),
              0 === A.type &&
                (this.ctx.translate(A.offsetX, A.offsetY),
                this.ctx.transform(
                  A.matrix[0],
                  A.matrix[1],
                  A.matrix[2],
                  A.matrix[3],
                  A.matrix[4],
                  A.matrix[5],
                ),
                this.ctx.translate(-A.offsetX, -A.offsetY)),
              Bs(A) && (this.path(A.path), this.ctx.clip()),
              this._activeEffects.push(A);
          }),
          (Ds.prototype.popEffect = function () {
            this._activeEffects.pop(), this.ctx.restore();
          }),
          (Ds.prototype.renderStack = function (e) {
            return a(this, void 0, void 0, function () {
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return e.element.container.styles.isVisible()
                      ? [4, this.renderStackContent(e)]
                      : [3, 2];
                  case 1:
                    A.sent(), (A.label = 2);
                  case 2:
                    return [2];
                }
              });
            });
          }),
          (Ds.prototype.renderNode = function (e) {
            return a(this, void 0, void 0, function () {
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return (
                      Pt(e.container.flags, 16),
                      e.container.styles.isVisible()
                        ? [4, this.renderNodeBackgroundAndBorders(e)]
                        : [3, 3]
                    );
                  case 1:
                    return A.sent(), [4, this.renderNodeContent(e)];
                  case 2:
                    A.sent(), (A.label = 3);
                  case 3:
                    return [2];
                }
              });
            });
          }),
          (Ds.prototype.renderTextWithLetterSpacing = function (t, A, r) {
            var B = this;
            0 === A
              ? this.ctx.fillText(t.text, t.bounds.left, t.bounds.top + r)
              : Zr(t.text).reduce(function (A, e) {
                  return (
                    B.ctx.fillText(e, A, t.bounds.top + r),
                    A + B.ctx.measureText(e).width
                  );
                }, t.bounds.left);
          }),
          (Ds.prototype.createFontStyle = function (A) {
            var e = A.fontVariant
                .filter(function (A) {
                  return "normal" === A || "small-caps" === A;
                })
                .join(""),
              t = Gs(A.fontFamily).join(", "),
              r = WA(A.fontSize)
                ? "" + A.fontSize.number + A.fontSize.unit
                : A.fontSize.number + "px";
            return [[A.fontStyle, e, A.fontWeight, r, t].join(" "), t, r];
          }),
          (Ds.prototype.renderTextNode = function (i, Q) {
            return a(this, void 0, void 0, function () {
              var e,
                t,
                r,
                B,
                n,
                s,
                o = this;
              return H(this, function (A) {
                return (
                  (r = this.createFontStyle(Q)),
                  (e = r[0]),
                  (t = r[1]),
                  (r = r[2]),
                  (this.ctx.font = e),
                  (this.ctx.direction = 1 === Q.direction ? "rtl" : "ltr"),
                  (this.ctx.textAlign = "left"),
                  (this.ctx.textBaseline = "alphabetic"),
                  (r = this.fontMetrics.getMetrics(t, r)),
                  (B = r.baseline),
                  (n = r.middle),
                  (s = Q.paintOrder),
                  i.textBounds.forEach(function (t) {
                    s.forEach(function (A) {
                      switch (A) {
                        case 0:
                          (o.ctx.fillStyle = ie(Q.color)),
                            o.renderTextWithLetterSpacing(
                              t,
                              Q.letterSpacing,
                              B,
                            );
                          var e = Q.textShadow;
                          e.length &&
                            t.text.trim().length &&
                            (e
                              .slice(0)
                              .reverse()
                              .forEach(function (A) {
                                (o.ctx.shadowColor = ie(A.color)),
                                  (o.ctx.shadowOffsetX =
                                    A.offsetX.number * o.options.scale),
                                  (o.ctx.shadowOffsetY =
                                    A.offsetY.number * o.options.scale),
                                  (o.ctx.shadowBlur = A.blur.number),
                                  o.renderTextWithLetterSpacing(
                                    t,
                                    Q.letterSpacing,
                                    B,
                                  );
                              }),
                            (o.ctx.shadowColor = ""),
                            (o.ctx.shadowOffsetX = 0),
                            (o.ctx.shadowOffsetY = 0),
                            (o.ctx.shadowBlur = 0)),
                            Q.textDecorationLine.length &&
                              ((o.ctx.fillStyle = ie(
                                Q.textDecorationColor || Q.color,
                              )),
                              Q.textDecorationLine.forEach(function (A) {
                                switch (A) {
                                  case 1:
                                    o.ctx.fillRect(
                                      t.bounds.left,
                                      Math.round(t.bounds.top + B),
                                      t.bounds.width,
                                      1,
                                    );
                                    break;
                                  case 2:
                                    o.ctx.fillRect(
                                      t.bounds.left,
                                      Math.round(t.bounds.top),
                                      t.bounds.width,
                                      1,
                                    );
                                    break;
                                  case 3:
                                    o.ctx.fillRect(
                                      t.bounds.left,
                                      Math.ceil(t.bounds.top + n),
                                      t.bounds.width,
                                      1,
                                    );
                                }
                              }));
                          break;
                        case 1:
                          Q.webkitTextStrokeWidth &&
                            t.text.trim().length &&
                            ((o.ctx.strokeStyle = ie(Q.webkitTextStrokeColor)),
                            (o.ctx.lineWidth = Q.webkitTextStrokeWidth),
                            (o.ctx.lineJoin = window.chrome
                              ? "miter"
                              : "round"),
                            o.ctx.strokeText(
                              t.text,
                              t.bounds.left,
                              t.bounds.top + B,
                            )),
                            (o.ctx.strokeStyle = ""),
                            (o.ctx.lineWidth = 0),
                            (o.ctx.lineJoin = "miter");
                      }
                    });
                  }),
                  [2]
                );
              });
            });
          }),
          (Ds.prototype.renderReplacedElement = function (A, e, t) {
            var r;
            t &&
              0 < A.intrinsicWidth &&
              0 < A.intrinsicHeight &&
              ((r = ls(A)),
              (e = rs(e)),
              this.path(e),
              this.ctx.save(),
              this.ctx.clip(),
              this.ctx.drawImage(
                t,
                0,
                0,
                A.intrinsicWidth,
                A.intrinsicHeight,
                r.left,
                r.top,
                r.width,
                r.height,
              ),
              this.ctx.restore());
          }),
          (Ds.prototype.renderNodeContent = function (w) {
            return a(this, void 0, void 0, function () {
              var e, t, r, B, n, s, o, i, Q, c, a, g;
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    this.applyEffects(w.getEffects(4)),
                      (e = w.container),
                      (t = w.curves),
                      (r = e.styles),
                      (B = 0),
                      (n = e.textNodes),
                      (A.label = 1);
                  case 1:
                    return B < n.length
                      ? ((s = n[B]), [4, this.renderTextNode(s, r)])
                      : [3, 4];
                  case 2:
                    A.sent(), (A.label = 3);
                  case 3:
                    return B++, [3, 1];
                  case 4:
                    if (!(e instanceof tB)) return [3, 8];
                    A.label = 5;
                  case 5:
                    return (
                      A.trys.push([5, 7, , 8]),
                      [4, this.context.cache.match(e.src)]
                    );
                  case 6:
                    return (
                      (Q = A.sent()),
                      this.renderReplacedElement(e, t, Q),
                      [3, 8]
                    );
                  case 7:
                    return (
                      A.sent(),
                      this.context.logger.error("Error loading image " + e.src),
                      [3, 8]
                    );
                  case 8:
                    if (
                      (e instanceof nB &&
                        this.renderReplacedElement(e, t, e.canvas),
                      !(e instanceof iB))
                    )
                      return [3, 12];
                    A.label = 9;
                  case 9:
                    return (
                      A.trys.push([9, 11, , 12]),
                      [4, this.context.cache.match(e.svg)]
                    );
                  case 10:
                    return (
                      (Q = A.sent()),
                      this.renderReplacedElement(e, t, Q),
                      [3, 12]
                    );
                  case 11:
                    return (
                      A.sent(),
                      this.context.logger.error(
                        "Error loading svg " + e.svg.substring(0, 255),
                      ),
                      [3, 12]
                    );
                  case 12:
                    return e instanceof vB && e.tree
                      ? [
                          4,
                          new Ds(this.context, {
                            scale: this.options.scale,
                            backgroundColor: e.backgroundColor,
                            x: 0,
                            y: 0,
                            width: e.width,
                            height: e.height,
                          }).render(e.tree),
                        ]
                      : [3, 14];
                  case 13:
                    (s = A.sent()),
                      e.width &&
                        e.height &&
                        this.ctx.drawImage(
                          s,
                          0,
                          0,
                          e.width,
                          e.height,
                          e.bounds.left,
                          e.bounds.top,
                          e.bounds.width,
                          e.bounds.height,
                        ),
                      (A.label = 14);
                  case 14:
                    if (
                      (e instanceof pB &&
                        ((i = Math.min(e.bounds.width, e.bounds.height)),
                        e.type === hB
                          ? e.checked &&
                            (this.ctx.save(),
                            this.path([
                              new Zn(
                                e.bounds.left + 0.39363 * i,
                                e.bounds.top + 0.79 * i,
                              ),
                              new Zn(
                                e.bounds.left + 0.16 * i,
                                e.bounds.top + 0.5549 * i,
                              ),
                              new Zn(
                                e.bounds.left + 0.27347 * i,
                                e.bounds.top + 0.44071 * i,
                              ),
                              new Zn(
                                e.bounds.left + 0.39694 * i,
                                e.bounds.top + 0.5649 * i,
                              ),
                              new Zn(
                                e.bounds.left + 0.72983 * i,
                                e.bounds.top + 0.23 * i,
                              ),
                              new Zn(
                                e.bounds.left + 0.84 * i,
                                e.bounds.top + 0.34085 * i,
                              ),
                              new Zn(
                                e.bounds.left + 0.39363 * i,
                                e.bounds.top + 0.79 * i,
                              ),
                            ]),
                            (this.ctx.fillStyle = ie(HB)),
                            this.ctx.fill(),
                            this.ctx.restore())
                          : e.type === dB &&
                            e.checked &&
                            (this.ctx.save(),
                            this.ctx.beginPath(),
                            this.ctx.arc(
                              e.bounds.left + i / 2,
                              e.bounds.top + i / 2,
                              i / 4,
                              0,
                              2 * Math.PI,
                              !0,
                            ),
                            (this.ctx.fillStyle = ie(HB)),
                            this.ctx.fill(),
                            this.ctx.restore())),
                      xs(e) && e.value.length)
                    ) {
                      switch (
                        ((c = this.createFontStyle(r)),
                        (a = c[0]),
                        (i = c[1]),
                        (c = this.fontMetrics.getMetrics(a, i).baseline),
                        (this.ctx.font = a),
                        (this.ctx.fillStyle = ie(r.color)),
                        (this.ctx.textBaseline = "alphabetic"),
                        (this.ctx.textAlign = Ss(e.styles.textAlign)),
                        (g = ls(e)),
                        (o = 0),
                        e.styles.textAlign)
                      ) {
                        case 1:
                          o += g.width / 2;
                          break;
                        case 2:
                          o += g.width;
                      }
                      (i = g.add(o, 0, 0, -g.height / 2 + 1)),
                        this.ctx.save(),
                        this.path([
                          new Zn(g.left, g.top),
                          new Zn(g.left + g.width, g.top),
                          new Zn(g.left + g.width, g.top + g.height),
                          new Zn(g.left, g.top + g.height),
                        ]),
                        this.ctx.clip(),
                        this.renderTextWithLetterSpacing(
                          new Jr(e.value, i),
                          r.letterSpacing,
                          c,
                        ),
                        this.ctx.restore(),
                        (this.ctx.textBaseline = "alphabetic"),
                        (this.ctx.textAlign = "left");
                    }
                    if (!Pt(e.styles.display, 2048)) return [3, 20];
                    if (null === e.styles.listStyleImage) return [3, 19];
                    if (0 !== (c = e.styles.listStyleImage).type)
                      return [3, 18];
                    (Q = void 0), (c = c.url), (A.label = 15);
                  case 15:
                    return (
                      A.trys.push([15, 17, , 18]),
                      [4, this.context.cache.match(c)]
                    );
                  case 16:
                    return (
                      (Q = A.sent()),
                      this.ctx.drawImage(
                        Q,
                        e.bounds.left - (Q.width + 10),
                        e.bounds.top,
                      ),
                      [3, 18]
                    );
                  case 17:
                    return (
                      A.sent(),
                      this.context.logger.error(
                        "Error loading list-style-image " + c,
                      ),
                      [3, 18]
                    );
                  case 18:
                    return [3, 20];
                  case 19:
                    w.listValue &&
                      -1 !== e.styles.listStyleType &&
                      ((a = this.createFontStyle(r)[0]),
                      (this.ctx.font = a),
                      (this.ctx.fillStyle = ie(r.color)),
                      (this.ctx.textBaseline = "middle"),
                      (this.ctx.textAlign = "right"),
                      (g = new d(
                        e.bounds.left,
                        e.bounds.top + Ue(e.styles.paddingTop, e.bounds.width),
                        e.bounds.width,
                        Ye(r.lineHeight, r.fontSize.number) / 2 + 1,
                      )),
                      this.renderTextWithLetterSpacing(
                        new Jr(w.listValue, g),
                        r.letterSpacing,
                        Ye(r.lineHeight, r.fontSize.number) / 2 + 2,
                      ),
                      (this.ctx.textBaseline = "bottom"),
                      (this.ctx.textAlign = "left")),
                      (A.label = 20);
                  case 20:
                    return [2];
                }
              });
            });
          }),
          (Ds.prototype.renderStackContent = function (C) {
            return a(this, void 0, void 0, function () {
              var e, t, r, B, n, s, o, i, Q, c, a, g, w, U, l;
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return (
                      Pt(C.element.container.flags, 16),
                      [4, this.renderNodeBackgroundAndBorders(C.element)]
                    );
                  case 1:
                    A.sent(), (e = 0), (t = C.negativeZIndex), (A.label = 2);
                  case 2:
                    return e < t.length
                      ? ((l = t[e]), [4, this.renderStack(l)])
                      : [3, 5];
                  case 3:
                    A.sent(), (A.label = 4);
                  case 4:
                    return e++, [3, 2];
                  case 5:
                    return [4, this.renderNodeContent(C.element)];
                  case 6:
                    A.sent(), (r = 0), (B = C.nonInlineLevel), (A.label = 7);
                  case 7:
                    return r < B.length
                      ? ((l = B[r]), [4, this.renderNode(l)])
                      : [3, 10];
                  case 8:
                    A.sent(), (A.label = 9);
                  case 9:
                    return r++, [3, 7];
                  case 10:
                    (n = 0), (s = C.nonPositionedFloats), (A.label = 11);
                  case 11:
                    return n < s.length
                      ? ((l = s[n]), [4, this.renderStack(l)])
                      : [3, 14];
                  case 12:
                    A.sent(), (A.label = 13);
                  case 13:
                    return n++, [3, 11];
                  case 14:
                    (o = 0), (i = C.nonPositionedInlineLevel), (A.label = 15);
                  case 15:
                    return o < i.length
                      ? ((l = i[o]), [4, this.renderStack(l)])
                      : [3, 18];
                  case 16:
                    A.sent(), (A.label = 17);
                  case 17:
                    return o++, [3, 15];
                  case 18:
                    (Q = 0), (c = C.inlineLevel), (A.label = 19);
                  case 19:
                    return Q < c.length
                      ? ((l = c[Q]), [4, this.renderNode(l)])
                      : [3, 22];
                  case 20:
                    A.sent(), (A.label = 21);
                  case 21:
                    return Q++, [3, 19];
                  case 22:
                    (a = 0),
                      (g = C.zeroOrAutoZIndexOrTransformedOrOpacity),
                      (A.label = 23);
                  case 23:
                    return a < g.length
                      ? ((l = g[a]), [4, this.renderStack(l)])
                      : [3, 26];
                  case 24:
                    A.sent(), (A.label = 25);
                  case 25:
                    return a++, [3, 23];
                  case 26:
                    (w = 0), (U = C.positiveZIndex), (A.label = 27);
                  case 27:
                    return w < U.length
                      ? ((l = U[w]), [4, this.renderStack(l)])
                      : [3, 30];
                  case 28:
                    A.sent(), (A.label = 29);
                  case 29:
                    return w++, [3, 27];
                  case 30:
                    return [2];
                }
              });
            });
          }),
          (Ds.prototype.mask = function (A) {
            this.ctx.beginPath(),
              this.ctx.moveTo(0, 0),
              this.ctx.lineTo(this.canvas.width, 0),
              this.ctx.lineTo(this.canvas.width, this.canvas.height),
              this.ctx.lineTo(0, this.canvas.height),
              this.ctx.lineTo(0, 0),
              this.formatPath(A.slice(0).reverse()),
              this.ctx.closePath();
          }),
          (Ds.prototype.path = function (A) {
            this.ctx.beginPath(), this.formatPath(A), this.ctx.closePath();
          }),
          (Ds.prototype.formatPath = function (A) {
            var r = this;
            A.forEach(function (A, e) {
              var t = $n(A) ? A.start : A;
              0 === e ? r.ctx.moveTo(t.x, t.y) : r.ctx.lineTo(t.x, t.y),
                $n(A) &&
                  r.ctx.bezierCurveTo(
                    A.startControl.x,
                    A.startControl.y,
                    A.endControl.x,
                    A.endControl.y,
                    A.end.x,
                    A.end.y,
                  );
            });
          }),
          (Ds.prototype.renderRepeat = function (A, e, t, r) {
            this.path(A),
              (this.ctx.fillStyle = e),
              this.ctx.translate(t, r),
              this.ctx.fill(),
              this.ctx.translate(-t, -r);
          }),
          (Ds.prototype.resizeImage = function (A, e, t) {
            if (A.width === e && A.height === t) return A;
            var r = (
              null !== (r = this.canvas.ownerDocument) && void 0 !== r
                ? r
                : document
            ).createElement("canvas");
            return (
              (r.width = Math.max(1, e)),
              (r.height = Math.max(1, t)),
              r
                .getContext("2d")
                .drawImage(A, 0, 0, A.width, A.height, 0, 0, e, t),
              r
            );
          }),
          (Ds.prototype.renderBackgroundImage = function (f) {
            return a(this, void 0, void 0, function () {
              var h, e, d, t, r, B;
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    (h = f.styles.backgroundImage.length - 1),
                      (e = function (e) {
                        var t, r, B, n, s, o, i, Q, c, a, g, w, U, l, C, u, F;
                        return H(this, function (A) {
                          switch (A.label) {
                            case 0:
                              if (0 !== e.type) return [3, 5];
                              (t = void 0), (r = e.url), (A.label = 1);
                            case 1:
                              return (
                                A.trys.push([1, 3, , 4]),
                                [4, d.context.cache.match(r)]
                              );
                            case 2:
                              return (t = A.sent()), [3, 4];
                            case 3:
                              return (
                                A.sent(),
                                d.context.logger.error(
                                  "Error loading background-image " + r,
                                ),
                                [3, 4]
                              );
                            case 4:
                              return (
                                t &&
                                  ((B = Cs(f, h, [
                                    t.width,
                                    t.height,
                                    t.width / t.height,
                                  ])),
                                  (o = B[0]),
                                  (g = B[1]),
                                  (w = B[2]),
                                  (c = B[3]),
                                  (a = B[4]),
                                  (s = d.ctx.createPattern(
                                    d.resizeImage(t, c, a),
                                    "repeat",
                                  )),
                                  d.renderRepeat(o, s, g, w)),
                                [3, 6]
                              );
                            case 5:
                              1 === e.type
                                ? ((F = Cs(f, h, [null, null, null])),
                                  (o = F[0]),
                                  (g = F[1]),
                                  (w = F[2]),
                                  (c = F[3]),
                                  (a = F[4]),
                                  (C = Ee(e.angle, c, a)),
                                  (l = C[0]),
                                  (B = C[1]),
                                  (i = C[2]),
                                  (u = C[3]),
                                  (Q = C[4]),
                                  ((F =
                                    document.createElement("canvas")).width =
                                    c),
                                  (F.height = a),
                                  (C = F.getContext("2d")),
                                  (n = C.createLinearGradient(B, u, i, Q)),
                                  pe(e.stops, l).forEach(function (A) {
                                    return n.addColorStop(A.stop, ie(A.color));
                                  }),
                                  (C.fillStyle = n),
                                  C.fillRect(0, 0, c, a),
                                  0 < c &&
                                    0 < a &&
                                    ((s = d.ctx.createPattern(F, "repeat")),
                                    d.renderRepeat(o, s, g, w)))
                                : 2 === e.type &&
                                  ((u = Cs(f, h, [null, null, null])),
                                  (o = u[0]),
                                  (i = u[1]),
                                  (Q = u[2]),
                                  (c = u[3]),
                                  (a = u[4]),
                                  (l =
                                    0 === e.position.length
                                      ? [ge]
                                      : e.position),
                                  (g = Ue(l[0], c)),
                                  (w = Ue(l[l.length - 1], a)),
                                  (C = (function (A, e, t, r, B) {
                                    var n,
                                      s,
                                      o,
                                      i,
                                      Q = 0,
                                      c = 0;
                                    switch (A.size) {
                                      case 0:
                                        0 === A.shape
                                          ? (Q = c =
                                              Math.min(
                                                Math.abs(e),
                                                Math.abs(e - r),
                                                Math.abs(t),
                                                Math.abs(t - B),
                                              ))
                                          : 1 === A.shape &&
                                            ((Q = Math.min(
                                              Math.abs(e),
                                              Math.abs(e - r),
                                            )),
                                            (c = Math.min(
                                              Math.abs(t),
                                              Math.abs(t - B),
                                            )));
                                        break;
                                      case 2:
                                        0 === A.shape
                                          ? (Q = c =
                                              Math.min(
                                                Ie(e, t),
                                                Ie(e, t - B),
                                                Ie(e - r, t),
                                                Ie(e - r, t - B),
                                              ))
                                          : 1 === A.shape &&
                                            ((n =
                                              Math.min(
                                                Math.abs(t),
                                                Math.abs(t - B),
                                              ) /
                                              Math.min(
                                                Math.abs(e),
                                                Math.abs(e - r),
                                              )),
                                            (o = (s = ye(r, B, e, t, !0))[0]),
                                            (i = s[1]),
                                            (c =
                                              n *
                                              (Q = Ie(o - e, (i - t) / n))));
                                        break;
                                      case 1:
                                        0 === A.shape
                                          ? (Q = c =
                                              Math.max(
                                                Math.abs(e),
                                                Math.abs(e - r),
                                                Math.abs(t),
                                                Math.abs(t - B),
                                              ))
                                          : 1 === A.shape &&
                                            ((Q = Math.max(
                                              Math.abs(e),
                                              Math.abs(e - r),
                                            )),
                                            (c = Math.max(
                                              Math.abs(t),
                                              Math.abs(t - B),
                                            )));
                                        break;
                                      case 3:
                                        0 === A.shape
                                          ? (Q = c =
                                              Math.max(
                                                Ie(e, t),
                                                Ie(e, t - B),
                                                Ie(e - r, t),
                                                Ie(e - r, t - B),
                                              ))
                                          : 1 === A.shape &&
                                            ((n =
                                              Math.max(
                                                Math.abs(t),
                                                Math.abs(t - B),
                                              ) /
                                              Math.max(
                                                Math.abs(e),
                                                Math.abs(e - r),
                                              )),
                                            (o = (s = ye(r, B, e, t, !1))[0]),
                                            (i = s[1]),
                                            (c =
                                              n *
                                              (Q = Ie(o - e, (i - t) / n))));
                                    }
                                    return (
                                      Array.isArray(A.size) &&
                                        ((Q = Ue(A.size[0], r)),
                                        (c =
                                          2 === A.size.length
                                            ? Ue(A.size[1], B)
                                            : Q)),
                                      [Q, c]
                                    );
                                  })(e, g, w, c, a)),
                                  (F = C[0]),
                                  (u = C[1]),
                                  0 < F &&
                                    0 < u &&
                                    ((U = d.ctx.createRadialGradient(
                                      i + g,
                                      Q + w,
                                      0,
                                      i + g,
                                      Q + w,
                                      F,
                                    )),
                                    pe(e.stops, 2 * F).forEach(function (A) {
                                      return U.addColorStop(
                                        A.stop,
                                        ie(A.color),
                                      );
                                    }),
                                    d.path(o),
                                    (d.ctx.fillStyle = U),
                                    F !== u
                                      ? ((l =
                                          f.bounds.left + 0.5 * f.bounds.width),
                                        (C =
                                          f.bounds.top + 0.5 * f.bounds.height),
                                        (F = 1 / (u = u / F)),
                                        d.ctx.save(),
                                        d.ctx.translate(l, C),
                                        d.ctx.transform(1, 0, 0, u, 0, 0),
                                        d.ctx.translate(-l, -C),
                                        d.ctx.fillRect(
                                          i,
                                          F * (Q - C) + C,
                                          c,
                                          a * F,
                                        ),
                                        d.ctx.restore())
                                      : d.ctx.fill())),
                                (A.label = 6);
                            case 6:
                              return h--, [2];
                          }
                        });
                      }),
                      (d = this),
                      (t = 0),
                      (r = f.styles.backgroundImage.slice(0).reverse()),
                      (A.label = 1);
                  case 1:
                    return t < r.length ? ((B = r[t]), [5, e(B)]) : [3, 4];
                  case 2:
                    A.sent(), (A.label = 3);
                  case 3:
                    return t++, [3, 1];
                  case 4:
                    return [2];
                }
              });
            });
          }),
          (Ds.prototype.renderSolidBorder = function (e, t, r) {
            return a(this, void 0, void 0, function () {
              return H(this, function (A) {
                return (
                  this.path(ws(r, t)),
                  (this.ctx.fillStyle = ie(e)),
                  this.ctx.fill(),
                  [2]
                );
              });
            });
          }),
          (Ds.prototype.renderDoubleBorder = function (t, r, B, n) {
            return a(this, void 0, void 0, function () {
              var e;
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return r < 3
                      ? [4, this.renderSolidBorder(t, B, n)]
                      : [3, 2];
                  case 1:
                    return A.sent(), [2];
                  case 2:
                    return (
                      (e = (function (A, e) {
                        switch (e) {
                          case 0:
                            return Hs(
                              A.topLeftBorderBox,
                              A.topLeftBorderDoubleOuterBox,
                              A.topRightBorderBox,
                              A.topRightBorderDoubleOuterBox,
                            );
                          case 1:
                            return Hs(
                              A.topRightBorderBox,
                              A.topRightBorderDoubleOuterBox,
                              A.bottomRightBorderBox,
                              A.bottomRightBorderDoubleOuterBox,
                            );
                          case 2:
                            return Hs(
                              A.bottomRightBorderBox,
                              A.bottomRightBorderDoubleOuterBox,
                              A.bottomLeftBorderBox,
                              A.bottomLeftBorderDoubleOuterBox,
                            );
                          default:
                            return Hs(
                              A.bottomLeftBorderBox,
                              A.bottomLeftBorderDoubleOuterBox,
                              A.topLeftBorderBox,
                              A.topLeftBorderDoubleOuterBox,
                            );
                        }
                      })(n, B)),
                      this.path(e),
                      (this.ctx.fillStyle = ie(t)),
                      this.ctx.fill(),
                      (e = (function (A, e) {
                        switch (e) {
                          case 0:
                            return Hs(
                              A.topLeftBorderDoubleInnerBox,
                              A.topLeftPaddingBox,
                              A.topRightBorderDoubleInnerBox,
                              A.topRightPaddingBox,
                            );
                          case 1:
                            return Hs(
                              A.topRightBorderDoubleInnerBox,
                              A.topRightPaddingBox,
                              A.bottomRightBorderDoubleInnerBox,
                              A.bottomRightPaddingBox,
                            );
                          case 2:
                            return Hs(
                              A.bottomRightBorderDoubleInnerBox,
                              A.bottomRightPaddingBox,
                              A.bottomLeftBorderDoubleInnerBox,
                              A.bottomLeftPaddingBox,
                            );
                          default:
                            return Hs(
                              A.bottomLeftBorderDoubleInnerBox,
                              A.bottomLeftPaddingBox,
                              A.topLeftBorderDoubleInnerBox,
                              A.topLeftPaddingBox,
                            );
                        }
                      })(n, B)),
                      this.path(e),
                      this.ctx.fill(),
                      [2]
                    );
                }
              });
            });
          }),
          (Ds.prototype.renderNodeBackgroundAndBorders = function (c) {
            return a(this, void 0, void 0, function () {
              var e,
                t,
                r,
                B,
                n,
                s,
                o,
                i,
                Q = this;
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return (this.applyEffects(c.getEffects(2)),
                    (e = c.container.styles),
                    (t = !oe(e.backgroundColor) || e.backgroundImage.length),
                    (r = [
                      {
                        style: e.borderTopStyle,
                        color: e.borderTopColor,
                        width: e.borderTopWidth,
                      },
                      {
                        style: e.borderRightStyle,
                        color: e.borderRightColor,
                        width: e.borderRightWidth,
                      },
                      {
                        style: e.borderBottomStyle,
                        color: e.borderBottomColor,
                        width: e.borderBottomWidth,
                      },
                      {
                        style: e.borderLeftStyle,
                        color: e.borderLeftColor,
                        width: e.borderLeftWidth,
                      },
                    ]),
                    (B = Ms(Es(e.backgroundClip, 0), c.curves)),
                    t || e.boxShadow.length)
                      ? (this.ctx.save(),
                        this.path(B),
                        this.ctx.clip(),
                        oe(e.backgroundColor) ||
                          ((this.ctx.fillStyle = ie(e.backgroundColor)),
                          this.ctx.fill()),
                        [4, this.renderBackgroundImage(c.container)])
                      : [3, 2];
                  case 1:
                    A.sent(),
                      this.ctx.restore(),
                      e.boxShadow
                        .slice(0)
                        .reverse()
                        .forEach(function (A) {
                          Q.ctx.save();
                          var t,
                            r,
                            B,
                            n,
                            e = ts(c.curves),
                            s = A.inset ? 0 : 1e4,
                            o =
                              ((t = -s + (A.inset ? 1 : -1) * A.spread.number),
                              (r = (A.inset ? 1 : -1) * A.spread.number),
                              (B = A.spread.number * (A.inset ? -2 : 2)),
                              (n = A.spread.number * (A.inset ? -2 : 2)),
                              e.map(function (A, e) {
                                switch (e) {
                                  case 0:
                                    return A.add(t, r);
                                  case 1:
                                    return A.add(t + B, r);
                                  case 2:
                                    return A.add(t + B, r + n);
                                  case 3:
                                    return A.add(t, r + n);
                                }
                                return A;
                              }));
                          A.inset
                            ? (Q.path(e), Q.ctx.clip(), Q.mask(o))
                            : (Q.mask(e), Q.ctx.clip(), Q.path(o)),
                            (Q.ctx.shadowOffsetX = A.offsetX.number + s),
                            (Q.ctx.shadowOffsetY = A.offsetY.number),
                            (Q.ctx.shadowColor = ie(A.color)),
                            (Q.ctx.shadowBlur = A.blur.number),
                            (Q.ctx.fillStyle = A.inset
                              ? ie(A.color)
                              : "rgba(0,0,0,1)"),
                            Q.ctx.fill(),
                            Q.ctx.restore();
                        }),
                      (A.label = 2);
                  case 2:
                    (s = n = 0), (o = r), (A.label = 3);
                  case 3:
                    return s < o.length
                      ? 0 !== (i = o[s]).style && !oe(i.color) && 0 < i.width
                        ? 2 !== i.style
                          ? [3, 5]
                          : [
                              4,
                              this.renderDashedDottedBorder(
                                i.color,
                                i.width,
                                n,
                                c.curves,
                                2,
                              ),
                            ]
                        : [3, 11]
                      : [3, 13];
                  case 4:
                    return A.sent(), [3, 11];
                  case 5:
                    return 3 !== i.style
                      ? [3, 7]
                      : [
                          4,
                          this.renderDashedDottedBorder(
                            i.color,
                            i.width,
                            n,
                            c.curves,
                            3,
                          ),
                        ];
                  case 6:
                    return A.sent(), [3, 11];
                  case 7:
                    return 4 !== i.style
                      ? [3, 9]
                      : [
                          4,
                          this.renderDoubleBorder(
                            i.color,
                            i.width,
                            n,
                            c.curves,
                          ),
                        ];
                  case 8:
                    return A.sent(), [3, 11];
                  case 9:
                    return [4, this.renderSolidBorder(i.color, n, c.curves)];
                  case 10:
                    A.sent(), (A.label = 11);
                  case 11:
                    n++, (A.label = 12);
                  case 12:
                    return s++, [3, 3];
                  case 13:
                    return [2];
                }
              });
            });
          }),
          (Ds.prototype.renderDashedDottedBorder = function (g, w, U, l, C) {
            return a(this, void 0, void 0, function () {
              var e, t, r, B, n, s, o, i, Q, c, a;
              return H(this, function (A) {
                return (
                  this.ctx.save(),
                  (Q = (function (A, e) {
                    switch (e) {
                      case 0:
                        return fs(
                          A.topLeftBorderStroke,
                          A.topRightBorderStroke,
                        );
                      case 1:
                        return fs(
                          A.topRightBorderStroke,
                          A.bottomRightBorderStroke,
                        );
                      case 2:
                        return fs(
                          A.bottomRightBorderStroke,
                          A.bottomLeftBorderStroke,
                        );
                      default:
                        return fs(
                          A.bottomLeftBorderStroke,
                          A.topLeftBorderStroke,
                        );
                    }
                  })(l, U)),
                  (e = ws(l, U)),
                  2 === C && (this.path(e), this.ctx.clip()),
                  (s = $n(e[0])
                    ? ((t = e[0].start.x), e[0].start.y)
                    : ((t = e[0].x), e[0].y)),
                  (o = $n(e[1])
                    ? ((r = e[1].end.x), e[1].end.y)
                    : ((r = e[1].x), e[1].y)),
                  (B = 0 === U || 2 === U ? Math.abs(t - r) : Math.abs(s - o)),
                  this.ctx.beginPath(),
                  3 === C ? this.formatPath(Q) : this.formatPath(e.slice(0, 2)),
                  (n = w < 3 ? 3 * w : 2 * w),
                  (s = w < 3 ? 2 * w : w),
                  3 === C && (s = n = w),
                  (o = !0),
                  B <= 2 * n
                    ? (o = !1)
                    : B <= 2 * n + s
                      ? ((n *= i = B / (2 * n + s)), (s *= i))
                      : ((Q = Math.floor((B + s) / (n + s))),
                        (i = (B - Q * n) / (Q - 1)),
                        (s =
                          (Q = (B - (Q + 1) * n) / Q) <= 0 ||
                          Math.abs(s - i) < Math.abs(s - Q)
                            ? i
                            : Q)),
                  o &&
                    (3 === C
                      ? this.ctx.setLineDash([0, n + s])
                      : this.ctx.setLineDash([n, s])),
                  3 === C
                    ? ((this.ctx.lineCap = "round"), (this.ctx.lineWidth = w))
                    : (this.ctx.lineWidth = 2 * w + 1.1),
                  (this.ctx.strokeStyle = ie(g)),
                  this.ctx.stroke(),
                  this.ctx.setLineDash([]),
                  2 === C &&
                    ($n(e[0]) &&
                      ((c = e[3]),
                      (a = e[0]),
                      this.ctx.beginPath(),
                      this.formatPath([
                        new Zn(c.end.x, c.end.y),
                        new Zn(a.start.x, a.start.y),
                      ]),
                      this.ctx.stroke()),
                    $n(e[1]) &&
                      ((c = e[1]),
                      (a = e[2]),
                      this.ctx.beginPath(),
                      this.formatPath([
                        new Zn(c.end.x, c.end.y),
                        new Zn(a.start.x, a.start.y),
                      ]),
                      this.ctx.stroke())),
                  this.ctx.restore(),
                  [2]
                );
              });
            });
          }),
          (Ds.prototype.render = function (B) {
            return a(this, void 0, void 0, function () {
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return (
                      this.options.backgroundColor &&
                        ((this.ctx.fillStyle = ie(
                          this.options.backgroundColor,
                        )),
                        this.ctx.fillRect(
                          this.options.x,
                          this.options.y,
                          this.options.width,
                          this.options.height,
                        )),
                      (t = new as((e = B), null)),
                      (r = new cs(t)),
                      hs(t, r, r, (e = [])),
                      ds(t.container, e),
                      [4, this.renderStack(r)]
                    );
                  case 1:
                    return A.sent(), this.applyEffects([]), [2, this.canvas];
                }
                var e, t, r;
              });
            });
          }),
          Ds);
      function Ds(A, e) {
        A = Ls.call(this, A, e) || this;
        return (
          (A._activeEffects = []),
          (A.canvas = e.canvas || document.createElement("canvas")),
          (A.ctx = A.canvas.getContext("2d")),
          e.canvas ||
            ((A.canvas.width = Math.floor(e.width * e.scale)),
            (A.canvas.height = Math.floor(e.height * e.scale)),
            (A.canvas.style.width = e.width + "px"),
            (A.canvas.style.height = e.height + "px")),
          (A.fontMetrics = new Ks(document)),
          A.ctx.scale(A.options.scale, A.options.scale),
          A.ctx.translate(-e.x, -e.y),
          (A.ctx.textBaseline = "bottom"),
          (A._activeEffects = []),
          A.context.logger.debug(
            "Canvas renderer initialized (" +
              e.width +
              "x" +
              e.height +
              ") with scale " +
              e.scale,
          ),
          A
        );
      }
      var vs,
        xs = function (A) {
          return (
            A instanceof LB ||
            A instanceof yB ||
            (A instanceof pB && A.type !== dB && A.type !== hB)
          );
        },
        Ms = function (A, e) {
          switch (A) {
            case 0:
              return ts(e);
            case 2:
              return [
                e.topLeftContentBox,
                e.topRightContentBox,
                e.bottomRightContentBox,
                e.bottomLeftContentBox,
              ];
            default:
              return rs(e);
          }
        },
        Ss = function (A) {
          switch (A) {
            case 1:
              return "center";
            case 2:
              return "right";
            default:
              return "left";
          }
        },
        Ts = ["-apple-system", "system-ui"],
        Gs = function (A) {
          return /iPhone OS 15_(0|1)/.test(window.navigator.userAgent)
            ? A.filter(function (A) {
                return -1 === Ts.indexOf(A);
              })
            : A;
        },
        Os =
          (A(Vs, (vs = he)),
          (Vs.prototype.render = function (t) {
            return a(this, void 0, void 0, function () {
              var e;
              return H(this, function (A) {
                switch (A.label) {
                  case 0:
                    return (
                      (e = Nr(
                        this.options.width * this.options.scale,
                        this.options.height * this.options.scale,
                        this.options.scale,
                        this.options.scale,
                        t,
                      )),
                      [4, ks(e)]
                    );
                  case 1:
                    return (
                      (e = A.sent()),
                      this.options.backgroundColor &&
                        ((this.ctx.fillStyle = ie(
                          this.options.backgroundColor,
                        )),
                        this.ctx.fillRect(
                          0,
                          0,
                          this.options.width * this.options.scale,
                          this.options.height * this.options.scale,
                        )),
                      this.ctx.drawImage(
                        e,
                        -this.options.x * this.options.scale,
                        -this.options.y * this.options.scale,
                      ),
                      [2, this.canvas]
                    );
                }
              });
            });
          }),
          Vs);
      function Vs(A, e) {
        A = vs.call(this, A, e) || this;
        return (
          (A.canvas = e.canvas || document.createElement("canvas")),
          (A.ctx = A.canvas.getContext("2d")),
          (A.options = e),
          (A.canvas.width = Math.floor(e.width * e.scale)),
          (A.canvas.height = Math.floor(e.height * e.scale)),
          (A.canvas.style.width = e.width + "px"),
          (A.canvas.style.height = e.height + "px"),
          A.ctx.scale(A.options.scale, A.options.scale),
          A.ctx.translate(-e.x, -e.y),
          A.context.logger.debug(
            "EXPERIMENTAL ForeignObject renderer initialized (" +
              e.width +
              "x" +
              e.height +
              " at " +
              e.x +
              "," +
              e.y +
              ") with scale " +
              e.scale,
          ),
          A
        );
      }
      var ks = function (r) {
          return new Promise(function (A, e) {
            var t = new Image();
            (t.onload = function () {
              A(t);
            }),
              (t.onerror = e),
              (t.src =
                "data:image/svg+xml;charset=utf-8," +
                encodeURIComponent(new XMLSerializer().serializeToString(r)));
          });
        },
        Rs =
          ((Ns.prototype.debug = function () {
            for (var A = [], e = 0; e < arguments.length; e++)
              A[e] = arguments[e];
            this.enabled &&
              ("undefined" != typeof window &&
              window.console &&
              "function" == typeof console.debug
                ? console.debug.apply(
                    console,
                    t([this.id, this.getTime() + "ms"], A),
                  )
                : this.info.apply(this, A));
          }),
          (Ns.prototype.getTime = function () {
            return Date.now() - this.start;
          }),
          (Ns.prototype.info = function () {
            for (var A = [], e = 0; e < arguments.length; e++)
              A[e] = arguments[e];
            this.enabled &&
              "undefined" != typeof window &&
              window.console &&
              "function" == typeof console.info &&
              console.info.apply(
                console,
                t([this.id, this.getTime() + "ms"], A),
              );
          }),
          (Ns.prototype.warn = function () {
            for (var A = [], e = 0; e < arguments.length; e++)
              A[e] = arguments[e];
            this.enabled &&
              ("undefined" != typeof window &&
              window.console &&
              "function" == typeof console.warn
                ? console.warn.apply(
                    console,
                    t([this.id, this.getTime() + "ms"], A),
                  )
                : this.info.apply(this, A));
          }),
          (Ns.prototype.error = function () {
            for (var A = [], e = 0; e < arguments.length; e++)
              A[e] = arguments[e];
            this.enabled &&
              ("undefined" != typeof window &&
              window.console &&
              "function" == typeof console.error
                ? console.error.apply(
                    console,
                    t([this.id, this.getTime() + "ms"], A),
                  )
                : this.info.apply(this, A));
          }),
          (Ns.instances = {}),
          Ns);
      function Ns(A) {
        var e = A.id,
          A = A.enabled;
        (this.id = e), (this.enabled = A), (this.start = Date.now());
      }
      var Ps = ((Xs.instanceCount = 1), Xs);
      function Xs(A, e) {
        (this.windowBounds = e),
          (this.instanceName = "#" + Xs.instanceCount++),
          (this.logger = new Rs({ id: this.instanceName, enabled: A.logging })),
          (this.cache =
            null !== (e = A.cache) && void 0 !== e ? e : new On(this, A));
      }
      "undefined" != typeof window && Tn.setContext(window);
      var Js = function (u, F) {
          return a(void 0, void 0, void 0, function () {
            var e, t, r, B, n, s, o, i, Q, c, a, g, w, U, l, C;
            return H(this, function (A) {
              switch (A.label) {
                case 0:
                  if (!u || "object" != typeof u)
                    return [
                      2,
                      Promise.reject(
                        "Invalid element provided as first argument",
                      ),
                    ];
                  if (!(e = u.ownerDocument))
                    throw new Error("Element is not attached to a Document");
                  if (!(t = e.defaultView))
                    throw new Error("Document is not attached to a Window");
                  return (
                    (w = {
                      allowTaint:
                        null !== (U = F.allowTaint) && void 0 !== U && U,
                      imageTimeout:
                        null !== (c = F.imageTimeout) && void 0 !== c
                          ? c
                          : 15e3,
                      proxy: F.proxy,
                      useCORS: null !== (a = F.useCORS) && void 0 !== a && a,
                    }),
                    (U = h(
                      {
                        logging: null === (g = F.logging) || void 0 === g || g,
                        cache: F.cache,
                      },
                      w,
                    )),
                    (c = {
                      windowWidth:
                        null !== (c = F.windowWidth) && void 0 !== c
                          ? c
                          : t.innerWidth,
                      windowHeight:
                        null !== (a = F.windowHeight) && void 0 !== a
                          ? a
                          : t.innerHeight,
                      scrollX:
                        null !== (g = F.scrollX) && void 0 !== g
                          ? g
                          : t.pageXOffset,
                      scrollY:
                        null !== (w = F.scrollY) && void 0 !== w
                          ? w
                          : t.pageYOffset,
                    }),
                    (a = new d(
                      c.scrollX,
                      c.scrollY,
                      c.windowWidth,
                      c.windowHeight,
                    )),
                    (g = new Ps(U, a)),
                    (c =
                      null !== (w = F.foreignObjectRendering) &&
                      void 0 !== w &&
                      w),
                    (w = {
                      allowTaint:
                        null !== (U = F.allowTaint) && void 0 !== U && U,
                      onclone: F.onclone,
                      ignoreElements: F.ignoreElements,
                      inlineImages: c,
                      copyStyles: c,
                    }),
                    g.logger.debug(
                      "Starting document clone with size " +
                        a.width +
                        "x" +
                        a.height +
                        " scrolled to " +
                        -a.left +
                        "," +
                        -a.top,
                    ),
                    (U = new dn(g, u, w)),
                    (w = U.clonedReferenceElement)
                      ? [4, U.toIFrame(e, a)]
                      : [
                          2,
                          Promise.reject(
                            "Unable to find element in cloned iframe",
                          ),
                        ]
                  );
                case 1:
                  return ((r = A.sent()),
                  (l =
                    jB(w) || "HTML" === w.tagName
                      ? (function (A) {
                          var e = A.body,
                            t = A.documentElement;
                          if (!e || !t)
                            throw new Error("Unable to get document size");
                          (A = Math.max(
                            Math.max(e.scrollWidth, t.scrollWidth),
                            Math.max(e.offsetWidth, t.offsetWidth),
                            Math.max(e.clientWidth, t.clientWidth),
                          )),
                            (t = Math.max(
                              Math.max(e.scrollHeight, t.scrollHeight),
                              Math.max(e.offsetHeight, t.offsetHeight),
                              Math.max(e.clientHeight, t.clientHeight),
                            ));
                          return new d(0, 0, A, t);
                        })(w.ownerDocument)
                      : f(g, w)),
                  (B = l.width),
                  (n = l.height),
                  (s = l.left),
                  (o = l.top),
                  (i = Ys(g, w, F.backgroundColor)),
                  (l = {
                    canvas: F.canvas,
                    backgroundColor: i,
                    scale:
                      null !==
                        (l =
                          null !== (l = F.scale) && void 0 !== l
                            ? l
                            : t.devicePixelRatio) && void 0 !== l
                        ? l
                        : 1,
                    x: (null !== (l = F.x) && void 0 !== l ? l : 0) + s,
                    y: (null !== (l = F.y) && void 0 !== l ? l : 0) + o,
                    width:
                      null !== (l = F.width) && void 0 !== l ? l : Math.ceil(B),
                    height:
                      null !== (l = F.height) && void 0 !== l
                        ? l
                        : Math.ceil(n),
                  }),
                  c)
                    ? (g.logger.debug(
                        "Document cloned, using foreign object rendering",
                      ),
                      [4, new Os(g, l).render(w)])
                    : [3, 3];
                case 2:
                  return (Q = A.sent()), [3, 5];
                case 3:
                  return (
                    g.logger.debug(
                      "Document cloned, element located at " +
                        s +
                        "," +
                        o +
                        " with size " +
                        B +
                        "x" +
                        n +
                        " using computed rendering",
                    ),
                    g.logger.debug("Starting DOM parsing"),
                    (C = kB(g, w)),
                    i === C.styles.backgroundColor &&
                      (C.styles.backgroundColor = Le.TRANSPARENT),
                    g.logger.debug(
                      "Starting renderer for element at " +
                        l.x +
                        "," +
                        l.y +
                        " with size " +
                        l.width +
                        "x" +
                        l.height,
                    ),
                    [4, new bs(g, l).render(C)]
                  );
                case 4:
                  (Q = A.sent()), (A.label = 5);
                case 5:
                  return (
                    (null !== (C = F.removeContainer) && void 0 !== C && !C) ||
                      dn.destroy(r) ||
                      g.logger.error(
                        "Cannot detach cloned iframe as it is not in the DOM anymore",
                      ),
                    g.logger.debug("Finished rendering"),
                    [2, Q]
                  );
              }
            });
          });
        },
        Ys = function (A, e, t) {
          var r = e.ownerDocument,
            B = r.documentElement
              ? fe(A, getComputedStyle(r.documentElement).backgroundColor)
              : Le.TRANSPARENT,
            n = r.body
              ? fe(A, getComputedStyle(r.body).backgroundColor)
              : Le.TRANSPARENT,
            t =
              "string" == typeof t
                ? fe(A, t)
                : null === t
                  ? Le.TRANSPARENT
                  : 4294967295;
          return e === r.documentElement ? (oe(B) ? (oe(n) ? t : n) : B) : t;
        };
      return function (A, e) {
        return Js(A, (e = void 0 === e ? {} : e));
      };
    });
    screenshotRenderer = module.exports;
    if (typeof screenshotRenderer !== "function")
      throw new Error("截图组件无法初始化，请重新安装完整脚本");
    return screenshotRenderer;
  }

  function questionNodes() {
    const nodes = [...document.querySelectorAll(questionContainers)].filter(
      (node) => visible(node) && !node.closest(videoQuizBoxSelector),
    );
    const roots = nodes.filter(
      (node) => !nodes.some((other) => other !== node && other.contains(node)),
    );
    const selected = roots.flatMap((root) => {
      const children = nodes.filter(
        (node) => compoundQuestionParent(node) === root,
      );
      if (
        !children.length ||
        !children.every(
          (node) => questionStem(node) && compoundQuestionStem(node),
        )
      )
        return [root];
      const controls = [
        ...root.querySelectorAll(
          'input[type="radio"],input[type="checkbox"],input[type="text"],textarea,[contenteditable="true"]',
        ),
      ].filter(
        (element) => visible(element) && !element.closest(questionEditorNoise),
      );
      // Do not split a compound question if some of its answer controls or materials cannot be attributed to a child.
      return controls.length &&
        controls.every((element) =>
          children.some((node) => node.contains(element)),
        ) &&
        children.every((node) =>
          controls.some((element) => node.contains(element)),
        )
        ? children
        : [root];
    });
    const fallback = new Set();
    for (const answer of document.querySelectorAll(
      'input[type="radio"],input[type="checkbox"],input[type="text"],textarea,[contenteditable="true"],iframe',
    )) {
      if (
        !visible(answer) ||
        answer.closest(videoQuizBoxSelector + "," + questionEditorNoise) ||
        roots.some((node) => node.contains(answer))
      )
        continue;
      let node = answer.parentElement;
      for (
        let depth = 0;
        node && node !== document.body && depth < 10;
        depth++, node = node.parentElement
      ) {
        if (roots.some((root) => node.contains(root))) break;
        const text = cleanText(node);
        if (
          questionKind(text.slice(0, 100)) !== "unsupported" &&
          questionStem(node)
        ) {
          fallback.add(node);
          break;
        }
      }
    }
    const fallbackRoots = [...fallback];
    return [
      ...selected,
      ...fallbackRoots.filter(
        (node) =>
          !fallbackRoots.some(
            (other) => other !== node && other.contains(node),
          ),
      ),
    ].sort((left, right) =>
      left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
    );
  }

  async function captureQuestions(onlyIds = null) {
    if (frameCapturing) throw new Error("正在截图，请稍后重试");
    frameCapturing = true;
    try {
      const nodes = questionNodes();
      if (!nodes.length) throw new Error("本页未识别到题目，请先打开章节测验");
      const render = getScreenshotRenderer();
      if (document.fonts?.ready) await document.fonts.ready;
      const pages = [];
      const pageQuestionIds = [];
      let currentPageIds = new Set();
      const pageWidth = 1500;
      const pageHeight = 3000;
      const padding = 40;
      let canvas;
      let ctx;
      let used = 0;
      function newPage() {
        currentPageIds = new Set();
        canvas = document.createElement("canvas");
        canvas.width = pageWidth;
        canvas.height = pageHeight;
        ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("浏览器无法创建截图");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, pageWidth, pageHeight);
        used = padding;
      }
      function finishPage() {
        if (used <= padding) return;
        const cropped = document.createElement("canvas");
        cropped.width = pageWidth;
        cropped.height = Math.min(pageHeight, used + padding);
        cropped.getContext("2d").drawImage(canvas, 0, 0);
        pages.push(cropped.toDataURL("image/png"));
        pageQuestionIds.push([...currentPageIds]);
        cropped.width = cropped.height = 1;
        canvas.width = canvas.height = 1;
      }
      newPage();
      for (let index = 0; index < nodes.length; index++) {
        if (onlyIds && !onlyIds.includes("q" + (index + 1))) continue;
        const node = nodes[index];
        // Keep image blocks tied to one question, with bounded canvas memory.
        if (onlyIds && used > padding) {
          finishPage();
          newPage();
        }
        const width = Math.ceil(
          Math.max(node.scrollWidth, node.getBoundingClientRect().width),
        );
        const height = Math.ceil(
          Math.max(node.scrollHeight, node.getBoundingClientRect().height),
        );
        if (!width || !height)
          throw new Error("题目尺寸为空，请等待页面加载完成");
        // Tile unusually tall questions before rendering, keeping individual canvases bounded.
        const scale = Math.min(2, (pageWidth - padding * 2) / width);
        const tileHeight = Math.max(
          1,
          Math.floor((pageHeight - padding * 2 - 42) / scale),
        );
        for (let offset = 0; offset < height; offset += tileHeight) {
          const partHeight = Math.min(tileHeight, height - offset);
          const image = await render(node, {
            backgroundColor: "#ffffff",
            useCORS: true,
            allowTaint: false,
            imageTimeout: 15000,
            logging: false,
            scale,
            width,
            height: partHeight,
            y: offset,
            onclone: (cloned) => {
              // Preserve the real layout while removing inner scroll clipping in the clone.
              for (const question of cloned.querySelectorAll(
                ".TiMu,.questionLi,.question-item,.questionItem,.exam-question",
              )) {
                question.style.height = "auto";
                question.style.maxHeight = "none";
                question.style.overflow = "visible";
              }
            },
          });
          if (used + image.height + 42 + padding > pageHeight) {
            finishPage();
            newPage();
          }
          currentPageIds.add("q" + (index + 1));
          ctx.fillStyle = "#314658";
          ctx.font = "24px sans-serif";
          ctx.fillText(
            "题目 " + (index + 1) + (offset ? "（续）" : ""),
            padding,
            used + 26,
          );
          used += 42;
          ctx.drawImage(image, padding, used);
          used += image.height + 28;
          image.width = image.height = 1;
        }
      }
      finishPage();
      return { pages, pageQuestionIds, count: nodes.length };
    } finally {
      frameCapturing = false;
    }
  }

  function captureReply(data, source) {
    const session = captureSession;
    if (
      !session ||
      data.requestId !== session.id ||
      !session.pending.has(source)
    )
      return;
    session.pending.delete(source);
    if (data.error) session.errors.push(String(data.error).slice(0, 200));
    else if (
      Array.isArray(data.pages) &&
      data.pages.every(
        (page) =>
          typeof page === "string" && page.startsWith("data:image/png;base64,"),
      )
    ) {
      session.pages.push(...data.pages);
      session.count += Number(data.count) || 0;
    }
    if (!session.pending.size) clearTimeout(session.timeout);
    showCapture(session);
  }

  function startCapture() {
    if (!requireAgreement(diagnosticRoot, startCapture)) return;
    if (quizRun) stopQuiz("已停止自动测验，改为手动截图");
    if (captureSession?.discovering || captureSession?.pending.size) return;
    // Hold the page here until the user explicitly resumes playback.
    setPlaybackEnabled(false);
    if (captureSession) clearTimeout(captureSession.timeout);
    const session = {
      id: prefix + "-capture-" + ++sequence,
      pending: new Set(),
      discovered: new Map(),
      discovering: true,
      refreshTimers: [],
      pages: [],
      errors: [],
      count: 0,
    };
    captureSession = session;
    showCapture(session);
    // Request current state from every frame, including workers that have not yet sent a heartbeat.
    // Repeat briefly to catch frames that are being created as the quiz loads.
    refreshQuestionFrames(session);
    for (const delay of [600, 1200])
      session.refreshTimers.push(
        setTimeout(() => {
          if (captureSession === session) refreshQuestionFrames(session);
        }, delay),
      );
    session.refreshTimers.push(
      setTimeout(() => {
        if (captureSession !== session) return;
        session.discovering = false;
        captureDiscoveredQuestions(session);
      }, 1800),
    );
  }

  function refreshQuestionFrames(session) {
    const visited = new Set();
    function visit(target, depth) {
      if (!target || visited.has(target) || depth > 8 || visited.size > 512)
        return;
      visited.add(target);
      if (target !== window)
        post(target, "*", {
          type: "REFRESH_QUESTIONS",
          requestId: session.id,
          enabled: false,
        });
      try {
        // Window.length and indexed child access are available through cross-origin WindowProxy.
        for (let index = 0; index < target.length; index++)
          visit(target[index], depth + 1);
      } catch {
        /* A frame may close while enumerating it. */
      }
    }
    visit(window, 0);
    for (const frame of document.querySelectorAll("iframe"))
      visit(frame.contentWindow, 1);
  }

  function captureDiscoveredQuestions(session) {
    const targets = [...session.discovered.values()].filter(
      (frame) =>
        frame.source !== window &&
        frame.questionCount > 0 &&
        frameVisible(frame.source) !== false,
    );
    if (questionNodes().length) session.pending.add(window);
    for (const frame of targets) session.pending.add(frame.source);
    if (!session.pending.size) {
      session.empty = true;
      session.errors.push(
        "未识别到题目。请打开“章节测验”，等题目加载后直接点击“重新识别并截图”，无需关闭此窗口。",
      );
    }
    showCapture(session);
    if (!session.pending.size) return;
    session.timeout = setTimeout(() => {
      if (captureSession !== session || !session.pending.size) return;
      session.pending.clear();
      session.errors.push("部分题目截图超时，请等待页面加载完成后重试。");
      showCapture(session);
    }, 120000);
    if (session.pending.has(window)) {
      captureQuestions().then(
        (result) => captureReply({ requestId: session.id, ...result }, window),
        (error) =>
          captureReply({ requestId: session.id, error: error.message }, window),
      );
    }
    for (const frame of targets)
      post(frame.source, frame.origin, {
        type: "CAPTURE_QUESTIONS",
        requestId: session.id,
      });
  }

  const QUIZ_LABEL =
    /^(?:章节|单元)(?:测验|测试|测验题|测试题|检测)(?:[一二三四五六七八九十\d]*)$/;
  const VIDEO_TAB_LABEL =
    /^(?:课程|教学|学习)?(?:视频|音频|语音)(?:[一二三四五六七八九十\d]+)?$/;
  const MATERIAL_TAB_LABEL =
    /^(PPTX?|PDF|DOCX?|TXT|PPT文档|课件|课程课件|教学课件|文档|课程资料|学习资料|资料|电子书)$/i;
  const NON_TASK_TAB_LABEL =
    /^(学习引导|学习指导|学习指南|课程导学|学习导引|学习目标|导学|讨论|主题讨论|课堂讨论|课程讨论|章节讨论|拓展|拓展空间|知识拓展|拓展学习|拓展资料|延伸阅读|扩展|扩展阅读|扩展资料|学习拓展)$/;
  const materialFramePath =
    /\/ananas\/modules\/(?:pdf|pptx?|docx?|document|txt|innerbook)(?:\/|[?#]|$)/i;
  const SELECTED_TAB_ARIA =
    '[aria-selected="true"],[aria-current="page"],[aria-current="true"],[data-selected="true"]';
  const SELECTED_TAB =
    ".curr,.current,.currents,.active,.on,.cur,.activeTab,.tab-active,.selected,.select";
  const TAB_ELEMENTS = 'a,button,[role="tab"],li,span';

  const TAB_LOCK_ICON =
    '.jobLock,.job-lock,.icon_lock,[title="未解锁"],[aria-label="未解锁"]';
  const TAB_BADGE = "em,sup,.badge,.tab-badge,.tab-count,[data-task-count]";
  const compactTabText = (text) =>
    text.replace(/[\s\u200b-\u200f\ufeff]+/g, "");
  const removeTabOrdinal = (text) => {
    const label = text.replace(/^\d{1,3}[.．、]?/, "");
    return knownStudyTabLabel(label) ? label : text;
  };
  const studyTabLabel = (element) => {
    const text = removeTabOrdinal(compactTabText(cleanText(element)));
    if (!element?.querySelector?.(TAB_LOCK_ICON + "," + TAB_BADGE)) return text;
    const copy = element.cloneNode(true);
    copy.querySelectorAll(TAB_LOCK_ICON).forEach((icon) => icon.remove());
    const label = removeTabOrdinal(compactTabText(cleanText(copy)));
    copy.querySelectorAll(TAB_BADGE).forEach((badge) => {
      if (/^(?:\d+|[（(]\d+[)）])$/.test(compactTabText(cleanText(badge))))
        badge.remove();
    });
    const withoutBadge = removeTabOrdinal(compactTabText(cleanText(copy)));
    return knownStudyTabLabel(withoutBadge) ? withoutBadge : label;
  };

  const knownStudyTabLabel = (label) =>
    [VIDEO_TAB_LABEL, QUIZ_LABEL, MATERIAL_TAB_LABEL, NON_TASK_TAB_LABEL].some(
      (pattern) => pattern.test(label),
    );

  function studyTabGroup(element) {
    if (
      element.matches('[role="tab"]') ||
      element.parentElement?.matches('[role="tablist"]')
    )
      return element.parentElement;
    for (let item = element; item; item = item.parentElement) {
      const group = item.parentElement;
      const label = studyTabLabel(item);
      if (!group || !knownStudyTabLabel(label)) break;
      if (
        [...group.children].some(
          (other) =>
            other !== item &&
            visible(other) &&
            knownStudyTabLabel(studyTabLabel(other)) &&
            studyTabLabel(other) !== label,
        )
      )
        return group;
    }
    return null;
  }

  function studyTabs(doc) {
    const tabs = [...doc.querySelectorAll(TAB_ELEMENTS)].filter(visible);
    for (const element of doc.querySelectorAll("div,[onclick]")) {
      if (!visible(element)) continue;
      const label = studyTabLabel(element);
      const paired = knownStudyTabLabel(label) && studyTabGroup(element);
      // A plain div can be a tab when it sits alongside the other tab. The
      // site's click handler may be attached to their shared parent.
      if (
        paired ||
        (element.hasAttribute?.("onclick") && QUIZ_LABEL.test(label))
      )
        tabs.push(element);
    }
    return [...new Set(tabs)].sort((left, right) => {
      const relation = left.compareDocumentPosition?.(right) || 0;
      return relation & 4 ? -1 : relation & 2 ? 1 : 0;
    });
  }

  function selectedStudyTab(doc = document) {
    let selected = null;
    let highestRank = 0;
    for (const tab of studyTabs(doc)) {
      const label = studyTabLabel(tab);
      if (!knownStudyTabLabel(label)) continue;
      const group = studyTabGroup(tab);
      if (!group && !VIDEO_TAB_LABEL.test(label) && !QUIZ_LABEL.test(label))
        continue;
      let item = tab;
      while (group && item.parentElement && item.parentElement !== group)
        item = item.parentElement;
      const rank = [SELECTED_TAB_ARIA, SELECTED_TAB, ".hover"].findIndex(
        (selector) =>
          item.matches(selector) ||
          (!group && item.parentElement?.matches(selector)) ||
          [...item.querySelectorAll(selector)].some(visible),
      );
      if (rank < 0 || 3 - rank <= highestRank) continue;
      highestRank = 3 - rank;
      selected = tab;
      if (rank === 0) break;
    }
    return selected;
  }

  function guidanceContentVisible(doc) {
    const headings = new Set();
    for (const element of doc.querySelectorAll(
      "h1,h2,h3,h4,h5,h6,p,strong,b,div",
    )) {
      if (!visible(element) || element.closest('nav,aside,[role="tablist"]'))
        continue;
      const heading = studyTabLabel(element).replace(/[：:]$/, "");
      if (heading !== "学习目标" && heading !== "学习内容") continue;
      const block = element.closest("h1,h2,h3,h4,h5,h6,p,div") || element;
      const following = block.nextElementSibling;
      if (following && visible(following) && cleanText(following).length >= 8)
        headings.add(heading);
      if (headings.size === 2) return true;
    }
    return false;
  }

  function studyContentLoading() {
    return navigationDocuments().some((doc) =>
      [
        ...doc.querySelectorAll(
          '[aria-busy="true"],.loading,.loadingMask,.loading-mask,[role="progressbar"]',
        ),
      ].some(
        (element) =>
          visible(element) &&
          !element.closest('aside,nav,[role="navigation"]') &&
          (element.matches('[aria-busy="true"]') ||
            /^(?:正在)?(?:加载|载入)(?:中|.{0,24}内容)?.{0,12}$/.test(
              cleanText(element),
            )),
      ),
    );
  }

  function nonTaskPageDetected() {
    const docs = navigationDocuments();
    let unmarkedGuidance = false;
    for (const doc of docs) {
      const selected = selectedStudyTab(doc);
      if (
        selected &&
        (VIDEO_TAB_LABEL.test(studyTabLabel(selected)) ||
          QUIZ_LABEL.test(studyTabLabel(selected)))
      )
        continue;
      if (
        selected &&
        NON_TASK_TAB_LABEL.test(studyTabLabel(selected)) &&
        guidanceContentVisible(doc)
      )
        return true;
      if (!selected)
        unmarkedGuidance ||= studyTabs(doc).some((tab) => {
          if (!VIDEO_TAB_LABEL.test(studyTabLabel(tab))) return false;
          const group = studyTabGroup(tab);
          return (
            group &&
            [...group.children].some(
              (item) =>
                visible(item) &&
                /^(学习引导|学习指导|学习指南|课程导学|学习导引|导学)$/.test(
                  studyTabLabel(item),
                ),
            )
          );
        });
      if (
        [...doc.querySelectorAll("p,span,div,section")].some(
          (element) =>
            visible(element) &&
            /^(?:(?:本|当前)(?:页面|页|章节|小节))?(?:暂无|没有|无)任务点[。！!]?$/.test(
              studyTabLabel(element),
            ),
        )
      )
        return true;
    }
    return unmarkedGuidance && docs.some(guidanceContentVisible);
  }

  function unfinishedTaskOnPage() {
    const pendingLabel =
      /^(?:任务点\s*[:：]?\s*未完成|任务未完成|未完成任务点)[。！!]?$/;
    const bareLabel = /^任务点[。！!:：]?$/;
    return navigationDocuments().some((doc) =>
      [
        ...doc.querySelectorAll(
          '.ans-job,.ans-job-icon,[data-task-status],[title*="任务点"],[aria-label*="任务点"],p,span,div',
        ),
      ].some((marker) => {
        if (
          !visible(marker) ||
          marker.closest('aside,nav,[role="tablist"]') ||
          isCompletedTaskMarker(marker)
        )
          return false;
        // Attachment status applies only to this task, never to sibling tasks.
        if (belongsToCompletedTask(marker)) return false;
        if (marker.matches(".ans-job,.ans-job-icon")) return true;
        const labels = [
          marker.innerText,
          marker.getAttribute("title"),
          marker.getAttribute("aria-label"),
        ].map((label) => (label || "").trim());
        if (
          marker.matches(
            '[data-task-status="pending"],[data-task-status="incomplete"]',
          ) ||
          labels.some((label) => pendingLabel.test(label))
        )
          return true;
        if (!labels.some((label) => bareLabel.test(label))) return false;
        return !belongsToCompletedTask(marker);
      }),
    );
  }

  function belongsToCompletedTask(marker) {
    const task = marker.closest(videoTaskSelector);
    for (
      let badge = marker;
      badge && badge !== task && badge !== marker.ownerDocument.body;
      badge = badge.parentElement
    ) {
      if (
        !completeTaskLabel.test(cleanText(badge)) &&
        !badge.matches('.ans-job-icon,[role="status"]') &&
        badge !== marker
      )
        break;
      if (isCompletedTaskMarker(badge)) return true;
    }
    // A standalone icon can still inherit the verified status of its own attachment.
    return Boolean(
      task && hasCompletedTask(task) && taskAttachments(task).length <= 1,
    );
  }

  function loadedStudyContent() {
    for (const doc of navigationDocuments()) {
      if (
        doc !== document &&
        !courseDocumentPath.test(doc.location?.pathname || "")
      )
        continue;
      // The real cards page uses .ans-cc even for image-only or empty cards.
      // Task/video/quiz checks in choose() take precedence over this readiness signal.
      // Do not infer task presence from the selected tab's label or prose layout.
      if (
        doc !== document &&
        doc.readyState === "complete" &&
        [...doc.querySelectorAll(".ans-cc")].some(visible)
      )
        return true;
      const contents = doc.querySelectorAll(
        "main,article,.mainContent,.knowledge,.tab-content,[data-study-content],.ans-cc",
      );
      if (
        [...contents].some(
          (content) =>
            visible(content) &&
            [
              ...content.querySelectorAll("p,article,section,li,img,table"),
            ].some(
              (item) =>
                visible(item) &&
                !item.closest('aside,nav,[role="tablist"]') &&
                (item.tagName === "IMG"
                  ? item.complete && item.naturalWidth > 0
                  : cleanText(item).length >= 8),
            ),
        )
      )
        return true;
    }
    return false;
  }

  function tasklessCourseCard() {
    const cards = navigationDocuments().filter(
      (doc) =>
        doc !== document &&
        courseDocumentPath.test(doc.location?.pathname || "") &&
        [...doc.querySelectorAll(".ans-cc")].some(visible),
    );
    if (!cards.length || cards.some((doc) => doc.readyState !== "complete"))
      return false;
    return cards.every((doc) =>
      [...doc.querySelectorAll(".ans-cc")]
        .filter(visible)
        .every(
          (root) =>
            ![
              ...root.querySelectorAll(
                ".ans-job-icon,.ans-job,[data-task-status],[data-task-type],.video-task",
              ),
            ].some(
              (marker) =>
                visible(marker) &&
                !isCompletedTaskMarker(marker) &&
                !belongsToCompletedTask(marker),
            ),
        ),
    );
  }

  function materialPage(doc = document) {
    const selected = selectedStudyTab(doc);
    const label = selected && studyTabLabel(selected);
    if (label && (QUIZ_LABEL.test(label) || VIDEO_TAB_LABEL.test(label)))
      return false;
    if (label && MATERIAL_TAB_LABEL.test(label)) return true;
    const path =
      doc === document ? location.pathname : doc.location?.pathname || "";
    if (materialFramePath.test(path)) return true;
    return [...doc.querySelectorAll("iframe,object,embed")].some(
      (element) =>
        visible(element) &&
        (materialFramePath.test(
          element.src || element.getAttribute("data") || "",
        ) ||
          /^application\/pdf$/i.test(element.getAttribute("type") || "")),
    );
  }

  function materialDetected() {
    const selected = selectedStudyTab();
    if (
      selected &&
      (VIDEO_TAB_LABEL.test(studyTabLabel(selected)) ||
        QUIZ_LABEL.test(studyTabLabel(selected)))
    )
      return false;
    return (
      navigationDocuments().some((doc) => materialPage(doc)) ||
      [...quizFrames.values()].some((frame) => {
        if (
          frame.source === window ||
          !frame.material ||
          Date.now() - frame.seen >= 6000 ||
          frameVisible(frame.source) === false
        )
          return false;
        const token = materialFrameToken(frame.source);
        return token !== null && token === frame.materialToken;
      })
    );
  }

  function materialFrameToken(source) {
    if (source === window) return location.href;
    const order = playerFrameOrder(source);
    if (order === null) return null;
    for (const doc of navigationDocuments()) {
      for (const frame of doc.querySelectorAll("iframe")) {
        if (frame.contentWindow === source)
          return JSON.stringify([order, frame.src]);
      }
    }
    // Cross-origin nested workers must still belong to a visible frame in this page.
    return JSON.stringify(order);
  }

  function unfinishedVideoOnPage(frames) {
    const videos = [...remoteVideos.values()];
    if (
      candidates().some(
        (video) =>
          playerFrameOrder(video.source) && !completedVideoTask(video, frames),
      )
    )
      return true;
    for (const doc of navigationDocuments()) {
      // Inner players cannot see the completion badge in the parent cards document.
      // A verified completed attachment covers only its own player subtree.
      if (
        frames.some((frame) => insidePlayerFrame(doc.defaultView, frame.order))
      )
        continue;
      if (
        [...doc.querySelectorAll(mediaElementSelector)].some(
          (video) =>
            mediaVisible(video) && !video.ended && !videoTaskCompleted(video),
        )
      )
        return true;
      if (
        [...doc.querySelectorAll(PLAY_BUTTONS)].some(
          (button) => visible(button) && !videoTaskCompleted(button),
        )
      )
        return true;
      for (const frame of doc.querySelectorAll("iframe")) {
        if (
          !visible(frame) ||
          !videoFramePath.test(frame.src) ||
          videoTaskCompleted(frame)
        )
          continue;
        const order = playerFrameOrder(frame.contentWindow);
        // A player reported as finished is still present in its frame.
        const records =
          order &&
          videos.filter(
            (video) => video.visible && insidePlayerFrame(video.source, order),
          );
        if (
          !records?.length ||
          records.some(
            (video) => !video.ended && !completedVideoTask(video, frames),
          )
        )
          return true;
      }
    }
    return false;
  }

  function quizPage(knownQuestions) {
    const tab = selectedStudyTab();
    if (tab && QUIZ_LABEL.test(studyTabLabel(tab))) return true;
    const chapterControl = (node) =>
      visible(node) && !node.closest(videoQuizBoxSelector);
    // Positive evidence of a quiz, not simply an absence of videos during loading.
    let answers =
      [
        ...document.querySelectorAll(
          'input[type="radio"],input[type="checkbox"]',
        ),
      ].some(chapterControl) ||
      [
        ...document.querySelectorAll(
          '.Zy_ulTop>li,.Zy_ulBottom>li,[role="radio"],[role="checkbox"]',
        ),
      ].some(chapterControl);
    if (!answers) {
      const questions = (knownQuestions ?? questionNodes()).map((node) => ({
        node,
        text: cleanText(node),
      }));
      answers = questions.some(
        ({ node, text }) =>
          questionKind(text.slice(0, 14000)) === "fill" &&
          blankControls(node).length,
      );
      if (!answers)
        return questions.some(
          ({ text }) =>
            correctChoicePattern.test(text) &&
            submittedChoicePattern.test(text),
        );
    }
    const hasQuestion = [
      ...document.querySelectorAll(
        ".TiMu,.questionLi,.Zy_TItle,.mark_table,.testPaper",
      ),
    ].some(chapterControl);
    const quizUrl = /\/(?:work|exam)\/(?:do|select|preview|study)/i.test(
      location.pathname,
    );
    const questionText =
      /【(?:单选题|多选题|判断题|填空题)】|[\[［](?:单选题|多选题|判断题|填空题)[\]］]/.test(
        (document.body?.innerText || "").slice(0, 100000),
      );
    // An embedded question inside a live video is not a separate quiz page.
    return (
      (hasQuestion || quizUrl || questionText) &&
      ![...document.querySelectorAll(mediaElementSelector)].some(mediaVisible)
    );
  }

  function frameVisible(source, doc = document, depth = 0) {
    if (source === window) return true;
    if (depth > 8) return null;
    for (const frame of doc.querySelectorAll("iframe")) {
      if (frame.contentWindow === source) return visible(frame);
      try {
        if (frame.contentDocument) {
          const found = frameVisible(source, frame.contentDocument, depth + 1);
          if (found !== null) return visible(frame) && found;
        }
      } catch {
        /* A cross-origin child reports its own quiz state. */
      }
    }
    return null;
  }

  function quizDetected(localQuiz = quizPage()) {
    if (localQuiz) return true;
    return [...quizFrames.values()].some(
      (frame) =>
        frame.quiz &&
        Date.now() - frame.seen < 6000 &&
        playerFrameOrder(frame.source),
    );
  }

  function chapterQuizTaskCompleted(detectedQuiz = quizDetected()) {
    const frames = quizTaskFrames();
    if (frames.some(quizAttachmentCompleted)) return true;
    if (
      !detectedQuiz &&
      !frames.length &&
      !QUIZ_LABEL.test(chapterHeading().replace(/\s/g, ""))
    )
      return false;
    const excluded =
      'aside,nav,[role="tablist"],[role="navigation"],[role="dialog"],' +
      chapterDirectory +
      "," +
      videoQuizBoxSelector;
    return navigationDocuments().some((doc) =>
      [
        ...doc.querySelectorAll(completionMarkers + "," + taskDoneSelector),
      ].some((marker) => {
        if (marker.closest(excluded) || !isCurrentCompletionMarker(marker))
          return false;
        if (marker.closest(videoTaskSelector)) return false;
        if (
          doc !== document &&
          !workFramePath.test(doc.location?.pathname || "") &&
          !courseDocumentPath.test(doc.location?.pathname || "")
        )
          return false;
        return [
          marker.getAttribute("title"),
          marker.getAttribute("aria-label"),
          cleanText(marker),
        ].some((label) => completeTaskLabel.test((label || "").trim()));
      }),
    );
  }

  function acknowledgeCompletedChapterQuiz() {
    if (quizOutcomeOnPage) return;
    quizOutcomeOnPage = "平台确认测验已完成";
    clearQuizCheckpoint();
    closeAutomaticCapture();
    quizFailureContext = "";
    quizPlaybackSuspension = null;
    renderQuizMode();
    status(
      "平台已标记章节测验任务点完成，继续检查同页其他任务",
      "quiz_completed",
    );
  }

  function skipQuiz() {
    if (!enabled || moving || quizSkipped || quizTimer || !quizDetected())
      return;
    quizTimer = setTimeout(() => {
      quizTimer = null;
      if (!enabled || moving || quizSkipped || !quizDetected()) return;
      if (Date.now() - pageArrived < 3000) return;
      const button = findNext(true);
      if (!button) return;
      if (findAdvanceConfirmation()) return;
      quizSkipped = true;
      navigate(button, "正在按设置跳过测验，进入下一页…", { fromQuiz: true });
    }, 3500);
  }

  function playbackConfig() {
    const owned = executorOwned();
    return {
      type: "CONFIG",
      enabled: enabled && owned,
      consentAccepted: localFeaturesAllowed(),
      studyMode,
      videoQuizMode,
      videoQuizGeneration,
      videoQuizTiming: quizTiming(),
      playbackRate,
      mutePlayback,
      lease: owned
        ? {
            key: leaseKey,
            owner: leaseOwner,
            expires: GM_getValue(leaseKey, null)?.expires || 0,
          }
        : null,
    };
  }

  function broadcastPlayback(requestState = false) {
    const frames = new Map(
      [...quizFrames.values(), ...remoteVideos.values()].map((frame) => [
        frame.source,
        frame,
      ]),
    );
    for (const frame of frames.values())
      if (frame.source !== window) {
        post(frame.source, frame.origin, playbackConfig());
        if (requestState && frame.id)
          post(frame.source, frame.origin, { type: "REPORT_PLAYBACK_STATE" });
      }
  }

  function send(payload) {
    if (isTop) receive(payload, window, location.origin);
    else if (controllerOrigin) post(window.top, controllerOrigin, payload);
  }

  const normalizeStudyTitle = (value) =>
    typeof value === "string"
      ? value.replace(/\s+/g, " ").trim().slice(0, 160)
      : "";
  const resourceTitleSelector =
    "[data-resource-title],[data-task-title],[data-file-name],.ans-attach-name,.video-name,.file-name";
  function studyResourceTitle(element) {
    if (!element) return "";
    const attachment = element.closest(videoTaskSelector);
    const label = attachment?.querySelector(resourceTitleSelector);
    for (const node of [element, attachment, label]) {
      if (!node) continue;
      const title = normalizeStudyTitle(
        node.getAttribute("data-resource-title") ||
          node.getAttribute("data-task-title") ||
          node.getAttribute("data-file-name") ||
          node.getAttribute("data-title") ||
          node.getAttribute("title") ||
          node.getAttribute("aria-label") ||
          (node.matches(resourceTitleSelector) ? cleanText(node) : ""),
      );
      if (
        title &&
        !/^(?:视频|音频|播放器|播放视频|任务点.*|video player|audio player)$/i.test(
          title,
        )
      )
        return title;
    }
    return "";
  }

  function reportPageState(requestId) {
    const questions = questionNodes();
    const quiz = quizPage(questions);
    const material = materialPage();
    const materialTitle = material
      ? studyResourceTitle(document.querySelector(resourceTitleSelector))
      : "";
    send({
      type: "PAGE_STATE",
      quiz,
      material,
      materialTitle,
      questionCount: questions.length,
      requestId,
    });
    return quiz;
  }

  function tell(record, type) {
    if (type !== "PAUSE" && !executorOwned()) return;
    const data = { type, id: record.id };
    if (record.source === window) command(data);
    else post(record.source, record.origin, data);
  }

  function visible(element) {
    if (!element || !element.isConnected) return false;
    const style = getComputedStyle(element);
    return (
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      element.getClientRects().length > 0
    );
  }

  function playerRoot(element) {
    return element.closest(mediaPlayerSelector) || element.parentElement;
  }

  function isCompletedTaskMarker(marker) {
    const markerText =
      typeof marker.innerText === "string"
        ? marker.innerText
        : [...marker.childNodes]
            .filter((node) => node.nodeType === 3)
            .map((node) => node.textContent)
            .join("");
    return (
      visible(marker) &&
      !marker.matches(taskPendingSelector) &&
      (marker.matches(taskDoneSelector + ",.ans-job-icon.ans-job-finished") ||
        [
          marker.getAttribute("title"),
          marker.getAttribute("aria-label"),
          markerText,
        ].some((label) => completeTaskLabel.test((label || "").trim())))
    );
  }

  function taskAttachments(task) {
    return [...task.querySelectorAll("video,audio,iframe")].filter(
      (element) =>
        element.closest(videoTaskSelector) === task &&
        (element.tagName === "IFRAME"
          ? visible(element) &&
            (videoFramePath.test(element.src) ||
              workFramePath.test(element.src) ||
              materialFramePath.test(element.src))
          : mediaVisible(element)),
    );
  }

  function hasCompletedTask(root) {
    if (
      !root?.querySelectorAll ||
      !visible(root) ||
      root.matches(taskPendingSelector)
    )
      return false;
    // A completed attachment can have a status class or attribute without a text badge.
    if (
      root.matches(videoTaskSelector) &&
      root.matches(taskDoneSelector + ",.ans-job-finished") &&
      taskAttachments(root).length <= 1
    )
      return true;
    return [
      ...root.querySelectorAll(completionMarkers + "," + taskDoneSelector),
    ].some((marker) => {
      const scope = marker.closest(videoTaskSelector);
      if (scope && scope !== root) return false;
      return isCompletedTaskMarker(marker);
    });
  }

  function videoTaskCompleted(element) {
    const task = element.closest?.(videoTaskSelector);
    if (task?.matches(taskPendingSelector)) return false;
    if (task && hasCompletedTask(task) && taskAttachments(task).length <= 1)
      return true;
    const framed = element.tagName === "IFRAME";
    const root = framed ? element : playerRoot(element);
    if (!framed && hasCompletedTask(root)) return true;
    // The marker and player can be separate children of the video attachment.
    // Stop at a wrapper that also contains another player.
    const player = "video,audio,video-js,iframe," + mediaPlayerSelector;
    for (
      let block = root || element, depth = 0;
      block && depth < 4;
      block = block.parentElement, depth++
    ) {
      const parent = block.parentElement;
      if (
        !parent ||
        parent === document.body ||
        parent === document.documentElement
      )
        break;
      const badge = block.previousElementSibling;
      if (
        badge &&
        (isCompletedTaskMarker(badge) ||
          (!badge.querySelector?.(player) &&
            completeTaskLabel.test(cleanText(badge)) &&
            hasCompletedTask(badge)))
      )
        return true;
      if (
        [...parent.querySelectorAll(player)].some(
          (other) =>
            other !== block &&
            !block.contains(other) &&
            !other.contains(block) &&
            visible(other) &&
            (other.tagName !== "IFRAME" || videoFramePath.test(other.src)),
        )
      )
        break;
    }
    return false;
  }

  function groupFor(element) {
    const root = playerRoot(element) || element;
    if (!groupIds.has(root))
      groupIds.set(root, prefix + "-group-" + ++sequence);
    return groupIds.get(root);
  }

  function launchButton(video) {
    if (video?.tagName === "AUDIO" && !video.paused) return null;
    const root = playerRoot(video);
    return root
      ? [
          ...root.querySelectorAll(
            video?.tagName === "AUDIO"
              ? PLAY_BUTTONS + ",.vjs-play-control"
              : PLAY_BUTTONS,
          ),
        ].find(visible)
      : null;
  }

  function clickLauncher(button) {
    if (!button || !visible(button) || clickedLaunchers.has(button)) return;
    clickedLaunchers.add(button);
    button.click();
  }

  function findAdvanceConfirmation() {
    // Match this specific unfinished-task notice and both of its choices in one small container.
    const prompt =
      /^当前(?:章节|小节)(?:还)?有任务点未完成[，,。]?是否去完成[?？]?$/;
    const clean = (element) =>
      String(
        element.innerText || element.textContent || element.value || "",
      ).replace(/[\s\u200b-\u200f\ufeff]/g, "");
    for (const doc of navigationDocuments()) {
      for (const message of doc.querySelectorAll(
        'div,p,span,[role="dialog"],dialog',
      )) {
        if (!visible(message) || !prompt.test(clean(message))) continue;
        let container = message;
        for (
          let depth = 0;
          container &&
          container !== doc.body &&
          container !== doc.documentElement &&
          depth < 7;
          depth++, container = container.parentElement
        ) {
          if (clean(container).length > 400) break;
          const controls = [
            ...container.querySelectorAll(
              'a,button,[role="button"],span,div,input[type="button"]',
            ),
          ].filter(visible);
          const next = controls.find((element) => clean(element) === "下一节");
          const learn = controls.find((element) => clean(element) === "去学习");
          if (next && learn) return next;
        }
      }
    }
    return null;
  }

  function handleAdvanceConfirmation() {
    if (!executorOwned()) return false;
    const next = findAdvanceConfirmation();
    if (!next) return false;
    const skippingQuiz =
      studyMode === "video" &&
      (quizDetected() || quizSkipped || navigationIntent?.fromQuiz);
    if (!enabled || quizRun || !skippingQuiz || unavailable(next)) {
      status("平台提示仍有任务点未完成，请按页面提示处理", "task_pending");
      return true;
    }
    if (!studyCardsReady()) {
      status("正在等待当前课程内容加载，请稍候…", "loading");
      return true;
    }
    const context = quizContext();
    if (navigationIntent?.confirmedContext === context) {
      return true;
    }
    pageAdvanceAttempted = true;
    moving = true;
    navigationIntent = {
      ...navigationIntent,
      fromQuiz: true,
      confirmedContext: context,
      expires: Date.now() + 15000,
    };
    status("正在按跳过测验设置确认下一节…", "navigation_started");
    next.click();
    return true;
  }

  const courseDocumentPath =
    /\/(?:mycourse\/studentstudy|knowledge\/cards)(?:[./]|$)/i;
  const nextControlLabel =
    /^(下一页|下页|下一节|下一章节|下一章|下一个视频|下一视频|下一课)$/;
  const nextControlSelector =
    'a,button,[role="button"],span,div,input[type="button"]';
  const nativeNextChapter =
    ".nextChapter,.next_chapternew,.orientationright,.prev_next.next";
  const interactiveNextControl =
    'a,button,[role="button"],input[type="button"],[onclick],' +
    nativeNextChapter;
  const chapterRowSelector =
    '[id^="cur"],[data-chapterid],[data-chapter-id],a[href*="chapterId="],a[href*="chapterid="]';
  const activeChapterRow =
    '.posCatalog_active,[aria-current="page"],[aria-current="true"],[aria-selected="true"]';
  const selectedChapterRow =
    activeChapterRow + ",.posCatalog_select,.catalog_select";
  const chapterDirectory =
    '#coursetree,[role="tree"],.catalog,.chapter-list,.chapterList,[data-chapter-list]';
  const finishedChapterBadge =
    ".icon_Completed,.icon-completed,.jobFinish,.job-finish";
  const pendingChapterBadge = ".icon_not,.jobUnfinishCount";
  const navigationHistoryKey = "cx-navigation-guard-v3-" + COURSE_ID;
  const pendingNavigationKey = "cx-navigation-pending-v3-" + COURSE_ID;

  function studyPageRoute(url) {
    const params = new Map(
      [...url.searchParams].map(([name, value]) => [name.toLowerCase(), value]),
    );
    return JSON.stringify([
      url.origin,
      url.pathname,
      params.get("courseid") || "",
      params.get("clazzid") || "",
      params.get("chapterid") || params.get("knowledgeid") || "",
      params.get("num") || params.get("cardid") || "",
    ]);
  }

  function courseCardNumber(url) {
    if (!courseDocumentPath.test(url.pathname)) return null;
    const raw = [...url.searchParams].find(
      ([name]) => name.toLowerCase() === "num",
    )?.[1];
    if (!/^\d+$/.test(raw || "")) return null;
    const number = Number(raw);
    return Number.isSafeInteger(number) ? number : null;
  }

  function chapterFromUrl(url) {
    return (
      url.searchParams.get("chapterId") ||
      url.searchParams.get("chapterid") ||
      url.searchParams.get("knowledgeId") ||
      url.searchParams.get("knowledgeid") ||
      ""
    );
  }

  function navigationTabKey() {
    const nativeTabs = [...document.querySelectorAll(".prev_ul > li")];
    const nativeIndex = nativeTabs.findIndex(
      (tab) =>
        visible(tab) && tab.matches(SELECTED_TAB_ARIA + "," + SELECTED_TAB),
    );
    if (nativeIndex >= 0) {
      const tab = nativeTabs[nativeIndex];
      return "native:" + (tab.getAttribute("cardid") || tab.id || nativeIndex);
    }
    const selected = selectedStudyTab();
    return selected
      ? selected.id ||
          selected.getAttribute("cardid") ||
          studyTabLabel(selected)
      : "";
  }

  function studyPageIdentity() {
    const frames = [];
    for (const frame of document.querySelectorAll("iframe[src]")) {
      if (!visible(frame)) continue;
      let url;
      try {
        url = new URL(frame.src, location.href);
      } catch {
        continue;
      }
      if (!courseDocumentPath.test(url.pathname)) continue;
      if (!frameIds.has(frame)) frameIds.set(frame, ++sequence);
      // Keep redraw signals separate from the route used to confirm navigation.
      let childId = null;
      try {
        const child = frame.contentDocument;
        if (child && child.URL !== "about:blank") {
          if (!frameIds.has(child)) frameIds.set(child, ++sequence);
          childId = frameIds.get(child);
          const childUrl = new URL(child.URL);
          if (courseDocumentPath.test(childUrl.pathname)) url = childUrl;
        }
      } catch {
        /* Cross-origin cards use the iframe URL. */
      }
      frames.push([frameIds.get(frame), url.href.split("#")[0], childId]);
    }
    const pageUrl = new URL(location.href);
    const chapter = currentChapterId();
    const numberedCards = [
      ...new Set(
        frames
          .map(([, address]) => {
            const url = new URL(address);
            return chapterFromUrl(url) === chapter
              ? courseCardNumber(url)
              : null;
          })
          .filter(Number.isInteger),
      ),
    ];
    return {
      route: studyPageRoute(pageUrl),
      chapter,
      cardNumber:
        courseCardNumber(pageUrl) ??
        (numberedCards.length === 1 ? numberedCards[0] : null),
      tab: navigationTabKey(),
      cards: [
        ...new Set(frames.map(([, url]) => studyPageRoute(new URL(url)))),
      ].sort(),
      headings: [
        ...document.querySelectorAll(
          "main h1,main h2,article h1,article h2,.mainContent h1,.mainContent h2,[data-study-page-title]",
        ),
      ]
        .filter(visible)
        .slice(0, 6)
        .map(cleanText),
      frames,
    };
  }

  function navigationPosition({ route, chapter, tab, cards, cardNumber }) {
    return { route, chapter, tab, cards, cardNumber };
  }

  function positionMovesBackward(before, after) {
    if (!before.chapter || !after.chapter) return false;
    if (before.chapter === after.chapter) {
      return (
        Number.isInteger(before.cardNumber) &&
        Number.isInteger(after.cardNumber) &&
        after.cardNumber < before.cardNumber
      );
    }
    const ids = [
      ...new Set(
        [...document.querySelectorAll(chapterRowSelector)]
          .filter(visible)
          .map(chapterId)
          .filter(Boolean),
      ),
    ];
    const previous = ids.indexOf(before.chapter);
    const current = ids.indexOf(after.chapter);
    return previous >= 0 && current >= 0 && current < previous;
  }

  function confirmedPageChange(before, after) {
    return (
      before.route !== after.route ||
      Boolean(
        before.chapter && after.chapter && before.chapter !== after.chapter,
      ) ||
      Boolean(before.tab && after.tab && before.tab !== after.tab) ||
      (before.cards.some((card) => !after.cards.includes(card)) &&
        after.cards.some((card) => !before.cards.includes(card)))
    );
  }

  function selectedChapterId() {
    const rows = [...document.querySelectorAll(chapterRowSelector)].filter(
      (row) => visible(row) && chapterId(row),
    );
    const active =
      rows.find((row) => row.matches(activeChapterRow)) ||
      rows.find(
        (row) =>
          row.closest(chapterDirectory) &&
          row.matches(SELECTED_TAB + ",.is-current"),
      );
    if (active) return chapterId(active);
    const pageChapter = document.querySelector("input#chapterIdid")?.value;
    if (/^\d+$/.test(pageChapter || "")) return pageChapter;
    const selected = [
      ...new Set(
        rows.filter((row) => row.matches(selectedChapterRow)).map(chapterId),
      ),
    ];
    return selected.length === 1 ? selected[0] : "";
  }

  function currentChapterId(params = new URLSearchParams(location.search)) {
    return (
      selectedChapterId() ||
      params.get("chapterId") ||
      params.get("chapterid") ||
      ""
    );
  }

  function currentChapterMarkedComplete() {
    const id = currentChapterId();
    if (!id) return false;
    const rows = [...document.querySelectorAll(chapterRowSelector)].filter(
      (row) =>
        visible(row) &&
        chapterId(row) === id &&
        (row.closest(chapterDirectory) || row.matches(".posCatalog_select")),
    );
    const statusBadges = rows
      .flatMap((row) => [
        row,
        ...row.querySelectorAll(
          finishedChapterBadge + "," + pendingChapterBadge,
        ),
      ])
      .filter(
        (marker) =>
          chapterId(marker.closest(chapterRowSelector)) === id &&
          visible(marker),
      );
    return (
      statusBadges.some((marker) => marker.matches(finishedChapterBadge)) &&
      !statusBadges.some(
        (marker) =>
          marker.matches(".icon_not") ||
          (marker.matches(".jobUnfinishCount") &&
            /[1-9]/.test(cleanText(marker))),
      )
    );
  }

  function chapterHeading() {
    const headings =
      ".chapter-title,.chapterTitle,.knowledge-title,.knowledgeTitle,[data-study-page-title]," +
      'main h1,main h2,article h1,article h2,.mainContent h1,.mainContent h2,h1,[role="heading"][aria-level="1"]';
    const heading = [...document.querySelectorAll(headings)].find(
      (element) =>
        visible(element) &&
        !element.closest('aside,nav,[role="navigation"],' + chapterDirectory) &&
        cleanText(element) !== "章节详情",
    );
    return cleanText(heading).slice(0, 160);
  }

  function backwardNavigationControl(element) {
    for (
      let node = element, depth = 0;
      node && depth < 3;
      node = node.parentElement, depth++
    ) {
      const handler = [
        node.getAttribute("onclick"),
        node.getAttribute("href"),
      ].join(" ");
      if (
        /\b(?:PCount\.)?previous\s*\(|\bhistory\.(?:back|go)\s*\(/i.test(
          handler,
        ) ||
        node.matches('.preChapter,.orientationleft,[rel="prev"]')
      )
        return true;
      if (depth && node.querySelector("a,button,[onclick]") !== element) break;
    }
    return [
      element.innerText,
      element.textContent,
      element.getAttribute("aria-label"),
      element.getAttribute("title"),
    ].some((text) =>
      /^(?:上一页|上页|上一节|上一章|上一章节|返回上一页|Previous|Prev)$/i.test(
        String(text || "").trim(),
      ),
    );
  }

  function navigationTarget(button) {
    if (backwardNavigationControl(button)) return { backward: true };
    const href = button.getAttribute("href");
    if (!href || /^(?:javascript:|#)/i.test(href)) return {};
    try {
      const fromUrl = new URL(button.ownerDocument.URL);
      const target = new URL(href, fromUrl);
      if (!validOrigin(target.origin)) return { backward: true };
      const id = chapterFromUrl(target);
      const course =
        target.searchParams.get("courseId") ||
        target.searchParams.get("courseid");
      if (course ? course !== COURSE_ID : target.origin !== fromUrl.origin)
        return { backward: true };
      const targetNumber = courseCardNumber(target);
      const current =
        targetNumber === null
          ? { chapter: currentChapterId() }
          : studyPageIdentity();
      const chapter =
        id || (target.pathname === fromUrl.pathname ? current.chapter : "");
      const cardNumber = courseCardNumber(fromUrl) ?? current.cardNumber;
      if (
        positionMovesBackward(
          { chapter: current.chapter, cardNumber },
          { chapter, cardNumber: targetNumber },
        )
      ) {
        return { backward: true };
      }
      return {
        key: studyPageRoute(target),
        sameChapterCard: targetNumber !== null && chapter === current.chapter,
      };
    } catch {
      return { backward: true };
    }
  }

  function recentNavigations() {
    try {
      const saved = JSON.parse(
        sessionStorage.getItem(navigationHistoryKey) || "[]",
      );
      return Array.isArray(saved)
        ? saved.filter((item) => item && Date.now() - item.at < 120000)
        : [];
    } catch {
      return [];
    }
  }

  function savePendingNavigation(attempt) {
    try {
      if (attempt)
        sessionStorage.setItem(pendingNavigationKey, JSON.stringify(attempt));
      else sessionStorage.removeItem(pendingNavigationKey);
    } catch {
      /* Storage restrictions do not relax direction or task checks. */
    }
  }

  function restorePendingNavigation() {
    try {
      const attempt = JSON.parse(
        sessionStorage.getItem(pendingNavigationKey) || "null",
      );
      savePendingNavigation(null);
      if (
        attempt?.from?.route &&
        Array.isArray(attempt.from.cards) &&
        attempt.expires > Date.now()
      )
        return attempt;
    } catch {
      /* Navigation can still be confirmed within this document. */
    }
    return null;
  }

  function confirmNavigationAttempt(attempt, page) {
    if (!attempt || !confirmedPageChange(attempt.from, page)) return false;
    try {
      const entries = recentNavigations();
      entries.push({
        from: JSON.stringify(attempt.from),
        to: attempt.to,
        at: Date.now(),
      });
      sessionStorage.setItem(
        navigationHistoryKey,
        JSON.stringify(entries.slice(-12)),
      );
    } catch {
      /* Storage restrictions do not relax direction or task checks. */
    }
    return true;
  }

  function navigate(button, message, { fromQuiz = false } = {}) {
    if (
      !localFeaturesAllowed() ||
      !executorOwned() ||
      moving ||
      pageAdvanceAttempted ||
      !button ||
      !visible(button) ||
      unavailable(button) ||
      findAdvanceConfirmation()
    )
      return;
    const target = navigationTarget(button);
    if (target.backward) {
      status(
        "已阻止返回上一页的自动跳转，请检查页面导航",
        "navigation_backward",
      );
      return;
    }
    if (!studyCardsReady()) {
      readyToAdvanceSince = 0;
      status("还未确认当前课程内容加载，请等待或按课程目录手动进入", "loading");
      return;
    }
    if (
      !fromQuiz &&
      (unfinishedTaskOnPage() ||
        studyContentLoading() ||
        candidates().some(
          (video) =>
            playerFrameOrder(video.source) &&
            !video.ended &&
            !completedVideoTask(video, completionFrames()),
        ))
    ) {
      readyToAdvanceSince = 0;
      status("仍有未完成媒体或任务，继续留在当前页", "task_pending");
      return;
    }
    const from = navigationPosition(studyPageIdentity());
    const fromKey = JSON.stringify(from);
    const to =
      target.key ||
      [button.id, cleanText(button), button.getAttribute("onclick") || ""].join(
        ":",
      );
    if (
      recentNavigations().some(
        (item) => item.from === fromKey && item.to === to,
      )
    ) {
      setPlaybackEnabled(false, false);
      status("检测到重复翻页，连播已暂停，请核对当前章节", "navigation_cycle");
      return;
    }
    pageAdvanceAttempted = true;
    moving = true;
    const pageDocuments = navigationDocuments();
    const attempt = { from, to, expires: Date.now() + 15000 };
    navigationIntent = {
      fromQuiz,
      expires: attempt.expires,
      attempt,
      completionMarkers: pageDocuments
        .flatMap((doc) => [
          ...doc.querySelectorAll(completionMarkers + "," + taskDoneSelector),
        ])
        .filter(isCompletedTaskMarker),
      cardsDocuments: pageDocuments
        .filter(
          (doc) =>
            doc !== document &&
            courseDocumentPath.test(doc.location?.pathname || ""),
        )
        .map((doc) => [doc, doc.URL]),
    };
    savePendingNavigation(attempt);
    status(message, "navigation_started");
    button.click();
  }

  function nextChapterLocked() {
    const currentId = currentChapterId();
    const rows = [...document.querySelectorAll(chapterRowSelector)].filter(
      (row) => visible(row) && chapterId(row),
    );
    const index = rows.findIndex((row) => chapterId(row) === currentId);
    if (index < 0) return false;
    const next = rows
      .slice(index + 1)
      .find(
        (row) =>
          chapterId(row) !== chapterId(rows[index]) &&
          !/(?:章节|单元)(?:测验|测试|检测)|考试|作业/.test(cleanText(row)),
      );
    return Boolean(
      next &&
        (unavailable(next) ||
          [...next.querySelectorAll(TAB_LOCK_ICON)].some(visible)),
    );
  }

  function findNext(reportUnavailable = false) {
    let pointsBackward = false;
    let disabled = false;
    let locked = false;
    let fallback = null;
    let sameChapterFallback = null;
    for (const doc of navigationDocuments()) {
      if (
        doc !== document &&
        !courseDocumentPath.test(doc.location?.pathname || "")
      )
        continue;
      for (const element of doc.querySelectorAll(nextControlSelector)) {
        if (
          !visible(element) ||
          element.closest(
            'aside,#coursetree,.posCatalog_select,.catalog_select,[role="tablist"],[role="dialog"],dialog,.TiMu,.questionLi,' +
              ".video-js,.prism-player,.plyr,.pdfViewer,.pdf-viewer,.ppt-viewer," +
              videoQuizBoxSelector,
          )
        )
          continue;
        if (
          !element.matches(interactiveNextControl) &&
          typeof element.onclick !== "function"
        )
          continue;
        const submit = element.closest(
          'button[type="submit"],input[type="submit"],button:not([type])',
        );
        if (submit?.form) continue;
        const labels = [
          element.innerText,
          element.textContent,
          element.value,
          element.getAttribute("title"),
          element.getAttribute("aria-label"),
        ];
        const label =
          labels
            .map((value) =>
              String(value || "").replace(
                /[\s\u200b-\u200f\ufeff>›»→〈〉《》＜＞]+/g,
                "",
              ),
            )
            .find((value) => nextControlLabel.test(value)) ||
          (element.matches(nativeNextChapter) ? "下一节" : "");
        if (!label) continue;
        const target = navigationTarget(element);
        if (target.backward) {
          pointsBackward = true;
          continue;
        }
        if (unavailable(element)) {
          disabled = true;
          continue;
        }
        if (
          !target.sameChapterCard &&
          /^下一(?:节|章节|章|课)$/.test(label) &&
          nextChapterLocked()
        ) {
          locked = true;
          continue;
        }
        if (element.matches(nativeNextChapter)) return element;
        if (target.sameChapterCard) sameChapterFallback ??= element;
        else fallback ??= element;
      }
    }
    if (sameChapterFallback) return sameChapterFallback;
    if (fallback && !locked) return fallback;
    if (reportUnavailable) {
      if (locked || nextChapterLocked())
        status(
          "下一节尚未解锁，请先按页面提示完成前置任务",
          "navigation_locked",
        );
      else if (pointsBackward)
        status("下一页入口指向前一节，请检查课程目录", "navigation_backward");
      else if (disabled)
        status("当前的下一页入口不可用，请检查课程目录", "navigation_missing");
      else
        status(
          "目前没有可用的「下一页」或「下一节」，请检查课程目录",
          "navigation_missing",
        );
    }
    return null;
  }

  function unavailable(element) {
    return Boolean(
      element.disabled ||
        element.getAttribute("aria-disabled") === "true" ||
        element.closest(
          '[disabled],[aria-disabled="true"],.disabled,.disable,.locked',
        ),
    );
  }

  function navigationDocuments(doc = document, depth = 0) {
    const docs = [doc];
    if (depth >= 8) return docs;
    for (const frame of doc.querySelectorAll("iframe")) {
      if (!visible(frame)) continue;
      try {
        if (frame.contentDocument)
          docs.push(...navigationDocuments(frame.contentDocument, depth + 1));
      } catch {
        /* Cross-origin player frames do not expose navigation controls. */
      }
    }
    return docs;
  }

  function chapterId(element) {
    const dataId =
      element.getAttribute("data-chapterid") ||
      element.getAttribute("data-chapter-id");
    if (/^\d+$/.test(dataId || "")) return dataId;
    const idMatch = /^cur(\d+)$/.exec(element.id || "");
    if (idMatch) return idMatch[1];
    const href = element.getAttribute("href");
    if (!href) return null;
    try {
      const url = new URL(href, location.href);
      if (
        !validOrigin(url.origin) ||
        !url.pathname.includes("/mycourse/studentstudy")
      )
        return null;
      const course =
        url.searchParams.get("courseId") || url.searchParams.get("courseid");
      if (course && course !== COURSE_ID) return null;
      const id =
        url.searchParams.get("chapterId") || url.searchParams.get("chapterid");
      return /^\d+$/.test(id || "") ? id : null;
    } catch {
      return null;
    }
  }

  function compareMediaOrder(a, b, frameOrders) {
    const left = [...frameOrders.get(a.source), a.order ?? 0];
    const right = [...frameOrders.get(b.source), b.order ?? 0];
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const delta = (left[i] ?? -1) - (right[i] ?? -1);
      if (delta) return delta;
    }
    return String(a.id).localeCompare(String(b.id));
  }

  function candidates() {
    const now = Date.now();
    const videos = [...remoteVideos.values()].filter(
      (v) =>
        now - v.seen < 8000 &&
        v.visible &&
        v.ready &&
        !v.ended &&
        !v.taskCompleted &&
        !v.manualPaused,
    );
    if (videos.length < 2) return videos;
    const frameOrders = new Map();
    for (const video of videos) {
      if (!frameOrders.has(video.source))
        frameOrders.set(
          video.source,
          playerFrameOrder(video.source) || [Number.MAX_SAFE_INTEGER],
        );
    }
    return videos.sort((a, b) => compareMediaOrder(a, b, frameOrders));
  }

  function completionFrames() {
    const frames = [];
    for (const doc of navigationDocuments()) {
      for (const frame of doc.querySelectorAll("iframe")) {
        if (
          !visible(frame) ||
          !videoFramePath.test(frame.src) ||
          !videoTaskCompleted(frame)
        )
          continue;
        const order = playerFrameOrder(frame.contentWindow);
        if (order) frames.push({ source: frame.contentWindow, order });
      }
    }
    return frames;
  }

  function insidePlayerFrame(source, frameOrder) {
    const order = playerFrameOrder(source);
    return Boolean(
      order && frameOrder.every((index, position) => order[position] === index),
    );
  }

  function completedVideoTask(video, frames) {
    return Boolean(
      (video?.visible &&
        video.taskCompleted &&
        Date.now() - video.seen < 6000) ||
        (video &&
          frames.some((frame) => insidePlayerFrame(video.source, frame.order))),
    );
  }

  function playerFrameOrder(source, doc = document, depth = 0) {
    if (source === window) return [];
    if (depth >= 8) return null;
    const elements = [...doc.querySelectorAll(playerOrderSelector)];
    for (const frame of doc.querySelectorAll("iframe")) {
      if (!visible(frame)) continue;
      const order = elements.indexOf(frame);
      if (frame.contentWindow === source) return [order];
      try {
        if (frame.contentDocument) {
          const nested = playerFrameOrder(
            source,
            frame.contentDocument,
            depth + 1,
          );
          if (nested) return [order, ...nested];
        } else {
          const nested = [];
          let child = source;
          while (
            child !== frame.contentWindow &&
            child !== window &&
            nested.length < 8
          ) {
            const parent = child.parent;
            let index = 0;
            while (index < parent.length && parent[index] !== child) index++;
            if (index === parent.length) break;
            nested.unshift(index);
            child = parent;
          }
          if (child === frame.contentWindow) return [order, ...nested];
        }
      } catch {
        /* This frame has no accessible position in the course. */
      }
    }
    return null;
  }

  function comparePlayerOrder(left, right) {
    for (let index = 0; index < Math.min(left.length, right.length); index++) {
      if (left[index] !== right[index]) return left[index] - right[index];
    }
    return left.length - right.length;
  }

  function firstPlaybackVideo(frames = []) {
    if (firstPlaybackTask) {
      return [...remoteVideos.values()].find(
        (video) =>
          video.source === firstPlaybackTask.source &&
          (video.id === firstPlaybackTask.id ||
            (firstPlaybackTask.kind === "launcher" &&
              ["video", "audio"].includes(video.kind) &&
              video.group === firstPlaybackTask.group)),
      );
    }
    let first = null;
    let firstOrder = null;
    for (const video of remoteVideos.values()) {
      if (!video.visible || Date.now() - video.seen >= 8000) continue;
      const frameOrder = playerFrameOrder(video.source);
      if (!frameOrder) continue;
      const order = [...frameOrder, video.order ?? 0];
      if (!first || comparePlayerOrder(order, firstOrder) < 0) {
        first = video;
        firstOrder = order;
      }
    }
    for (const frame of frames) {
      if (!first || comparePlayerOrder(frame.order, firstOrder) < 0) {
        first = {
          id: null,
          source: frame.source,
          taskCompleted: true,
          ended: false,
        };
        firstOrder = frame.order;
      }
    }
    if (!first) return null;
    for (const doc of navigationDocuments()) {
      for (const frame of doc.querySelectorAll("iframe")) {
        if (!visible(frame) || !videoFramePath.test(frame.src)) continue;
        const order = playerFrameOrder(frame.contentWindow);
        if (
          order &&
          comparePlayerOrder(order, firstOrder) < 0 &&
          !frames.some((known) => known.source === frame.contentWindow) &&
          ![...remoteVideos.values()].some(
            (video) => video.visible && insidePlayerFrame(video.source, order),
          )
        )
          return null;
      }
    }
    return first;
  }

  function allFinished() {
    // A lost/suspended frame is not evidence that its video finished.
    const detected = [...remoteVideos.values()].filter((v) => v.eligible);
    return detected.length > 0 && detected.every((v) => v.ended);
  }

  function quizTaskFrames() {
    const frames = navigationDocuments()
      .flatMap((doc) => [...doc.querySelectorAll("iframe")])
      .filter((frame) => visible(frame) && workFramePath.test(frame.src));
    const sources = new Set(frames.map((frame) => frame.contentWindow));
    // The legacy work module embeds the actual paper/result in a second work
    // iframe. Both frames belong to the single outer course attachment.
    return frames.filter((frame) => {
      let owner = frame.ownerDocument.defaultView;
      while (owner && owner !== window) {
        if (sources.has(owner)) return false;
        if (owner.parent === owner) break;
        owner = owner.parent;
      }
      return true;
    });
  }

  function quizAttachmentCompleted(frame) {
    const attachment = frame.closest(videoTaskSelector);
    if (
      !attachment ||
      attachment.matches(taskPendingSelector) ||
      attachment.querySelector(taskPendingSelector)
    )
      return false;
    const attachments = taskAttachments(attachment);
    if (attachments.length !== 1 || attachments[0] !== frame) return false;
    return [
      attachment,
      ...attachment.querySelectorAll(
        completionMarkers + "," + taskDoneSelector,
      ),
    ].some((marker) => {
      if (!isCurrentCompletionMarker(marker)) return false;
      const scope = marker.closest(videoTaskSelector);
      // Some legacy badges have the ans-job class on the badge itself.
      return (
        scope === attachment ||
        (scope === marker && !taskAttachments(scope).length)
      );
    });
  }

  function pendingQuizFrame(chapterQuizComplete = false) {
    const frames = quizTaskFrames();
    return frames.some((frame) => {
      if (completedQuizSources.has(frame.contentWindow)) return false;
      const task = frame.closest(videoTaskSelector);
      if (quizAttachmentCompleted(frame)) return false;
      if (
        chapterQuizComplete &&
        frames.length === 1 &&
        !task?.matches(taskPendingSelector) &&
        !task?.querySelector(taskPendingSelector)
      )
        return false;
      const state = quizFrames.get(frame.contentWindow);
      if (state && Date.now() - state.seen < 6000)
        return state.quiz || state.questionCount > 0;
      return true;
    });
  }

  function completedVideoSelection(firstOnly, frames, first) {
    if (firstOnly) return completedVideoTask(first, frames);
    const detected = [...remoteVideos.values()].filter(
      (video) => video.eligible,
    );
    const hasComplete =
      frames.length ||
      detected.some((video) => video.visible && video.taskCompleted);
    if (
      !hasComplete ||
      detected.some(
        (video) => !video.ended && !completedVideoTask(video, frames),
      )
    )
      return false;
    for (const doc of navigationDocuments()) {
      for (const frame of doc.querySelectorAll("iframe")) {
        if (!visible(frame) || !videoFramePath.test(frame.src)) continue;
        const order = playerFrameOrder(frame.contentWindow);
        if (
          !order ||
          (!frames.some((known) => known.source === frame.contentWindow) &&
            !detected.some(
              (video) =>
                (video.ended || completedVideoTask(video, frames)) &&
                insidePlayerFrame(video.source, order),
            ))
        )
          return false;
      }
    }
    return true;
  }

  function studyCardsReady() {
    return navigationDocuments().every((doc) =>
      [...doc.querySelectorAll("iframe")].every((frame) => {
        if (!visible(frame)) return true;
        try {
          if (!courseDocumentPath.test(new URL(frame.src, doc.URL).pathname))
            return true;
          const child = frame.contentDocument;
          return Boolean(
            child &&
              child.readyState === "complete" &&
              previousCardsDocuments.get(child) !== child.URL &&
              courseDocumentPath.test(child.location?.pathname || ""),
          );
        } catch {
          return false;
        }
      }),
    );
  }

  function isCurrentCompletionMarker(marker) {
    return (
      !previousCompletionMarkers.has(marker) && isCompletedTaskMarker(marker)
    );
  }

  function hasCurrentTaskCompletion() {
    const content =
      "main,article,.mainContent,.knowledge,.ans-cc,[data-study-content]," +
      videoTaskSelector;
    const ignored =
      'aside,nav,[role="tablist"],[role="dialog"],' +
      chapterDirectory +
      "," +
      videoQuizBoxSelector;
    return navigationDocuments().some((doc) =>
      [
        ...doc.querySelectorAll(completionMarkers + "," + taskDoneSelector),
      ].some(
        (marker) =>
          marker.closest(content) &&
          !marker.closest(ignored) &&
          isCurrentCompletionMarker(marker),
      ),
    );
  }

  function reassessNavigationAt(deadline) {
    if (advanceCheckTimer !== null && advanceCheckAt <= deadline) return;
    clearTimeout(advanceCheckTimer);
    advanceCheckAt = deadline;
    advanceCheckTimer = setTimeout(
      () => {
        advanceCheckTimer = null;
        if (enabled) scan();
      },
      Math.max(0, deadline - Date.now()),
    );
  }

  function waitForPlaybackState(record) {
    const now = Date.now();
    if (record.stateRequestAt == null) {
      record.stateRequestAt = now;
      if (record.source !== window) tell(record, "REPORT_PLAYBACK_STATE");
    }
    const deadline = record.stateRequestAt + 6000;
    if (now < deadline) {
      status("正在同步播放器状态，请稍候…", "media_sync");
      reassessNavigationAt(deadline);
    } else if (!document.hidden) {
      status(
        "播放器暂未响应，请检查视频是否已加载或手动播放，收到状态后将继续检测",
        "media_sync_timeout",
      );
    }
  }

  function choose(localQuiz) {
    if (!isTop || !localFeaturesAllowed() || !executorOwned()) return;
    if (!enabled) {
      if (
        !quizRun &&
        quizPlaybackSuspension &&
        quizPlaybackSuspension === quizContext() &&
        GM_getValue("enabled-" + COURSE_ID, false) &&
        chapterQuizTaskCompleted(quizDetected(localQuiz))
      ) {
        acknowledgeCompletedChapterQuiz();
        setPlaybackEnabled(true, false);
      }
      return;
    }
    if (
      moving &&
      navigationIntent &&
      Date.now() >= navigationIntent.expires &&
      !document.hidden
    ) {
      setPlaybackEnabled(false);
      status("点击下一页后未确认页面切换，连播已暂停", "navigation_timeout");
      return;
    }
    if (
      handleAdvanceConfirmation() ||
      moving ||
      pageAdvanceAttempted ||
      quizRun
    ) {
      readyToAdvanceSince = 0;
      return;
    }
    const detectedQuiz = quizDetected(localQuiz);
    let catalogComplete;
    const liveTasks = navigationDocuments()
      .map((doc) =>
        readNativeLiveTask(doc, {
          selectedLabel:
            doc === document ? studyTabLabel(selectedStudyTab()) : "",
          title: doc === document ? chapterHeading() : "",
          completeMarker: isCurrentCompletionMarker,
          chapterCompleted: () =>
            (catalogComplete ??= currentChapterMarkedComplete()),
        }),
      )
      .filter(Boolean);
    const incompleteLive = liveTasks.find((task) => task.state !== "complete");
    if (incompleteLive) {
      readyToAdvanceSince = 0;
      const code = "live_" + incompleteLive.state;
      status(logMessages[code][1], code);
      return;
    }
    const chapterQuizComplete = chapterQuizTaskCompleted(detectedQuiz);
    if (chapterQuizComplete) acknowledgeCompletedChapterQuiz();
    if (!chapterQuizComplete && detectedQuiz && !quizOutcomeOnPage) {
      readyToAdvanceSince = 0;
      if (autoQuiz) {
        maybeAutomaticQuiz();
        return;
      }
      if (studyMode === "copy") {
        if (copyQuizContext !== quizContext()) {
          copyQuizContext = quizContext();
          status("已停在章节测验，可截图复制或手动作答");
        }
        return;
      }
      skipQuiz();
      return;
    }
    copyQuizContext = "";
    clearTimeout(quizTimer);
    quizTimer = null;

    const unfinished = unfinishedTaskOnPage();
    const completedFrames = completionFrames();
    const media = candidates();
    const pendingMedia = media.some(
      (video) =>
        playerFrameOrder(video.source) &&
        !video.ended &&
        !completedVideoTask(video, completedFrames),
    );
    const lastActive = active && remoteVideos.get(active);
    const staleActivePending =
      lastActive &&
      !lastActive.ended &&
      !completedVideoTask(lastActive, completedFrames) &&
      playerFrameOrder(lastActive.source);
    const tasklessCard =
      !unfinished &&
      !pendingMedia &&
      !staleActivePending &&
      tasklessCourseCard();
    const firstOnly = playbackScope === "first" && !unfinished;
    const first = firstOnly ? firstPlaybackVideo(completedFrames) : null;
    const markedComplete = completedVideoSelection(
      firstOnly,
      completedFrames,
      first,
    );
    const playable = media.filter(
      (video) =>
        playerFrameOrder(video.source) &&
        !completedVideoTask(video, completedFrames),
    );
    const available = tasklessCard
      ? []
      : firstOnly
        ? playable.filter((video) => video.id === first?.id)
        : playable;
    const userStarted = available.find(
      (video) => video.id !== active && !video.paused && video.userStarted,
    );
    if (userStarted && !firstOnly) {
      const previousActive = remoteVideos.get(active);
      if (previousActive) tell(previousActive, "PAUSE");
      active = userStarted.id;
    }
    // Keep separate players from running simultaneously.
    if (firstOnly && active && active !== first?.id) active = null;
    if (active || firstOnly)
      for (const record of playable) {
        if (
          record.id !== (firstOnly ? first?.id : active) &&
          record.kind !== "launcher" &&
          !record.paused
        )
          tell(record, "PAUSE");
      }
    if (tasklessCard) active = null;
    if (active) {
      const current = remoteVideos.get(active);
      if (
        current &&
        !current.ended &&
        !completedVideoTask(current, completedFrames) &&
        Date.now() - current.seen >= 8000 &&
        playerFrameOrder(current.source)
      ) {
        readyToAdvanceSince = 0;
        waitForPlaybackState(current);
        return;
      }
      if (
        current &&
        !current.ended &&
        !completedVideoTask(current, completedFrames) &&
        Date.now() - current.seen < 8000 &&
        (current.kind !== "launcher" || (current.ready && current.visible))
      ) {
        readyToAdvanceSince = 0;
        if (current.paused) {
          if (current.manualPaused)
            status("视频已手动暂停；点击播放器播放可继续");
          else if (current.questionOpen) status("视频弹题处理中，等待继续播放");
          else if (
            current.kind !== "launcher" &&
            Date.now() - (current.lastPlayAttemptAt || 0) >= 4000
          ) {
            if ((current.playAttempts || 0) >= 4) {
              setPlaybackEnabled(false, false);
              status("媒体启动重试达到上限，已暂停，请检查播放器后继续");
            } else {
              current.playAttempts = (current.playAttempts || 0) + 1;
              current.lastPlayAttemptAt = Date.now();
              status("视频已暂停，正在重新启动播放…");
              tell(current, "PLAY");
            }
          }
        } else if (mediaStalled(current)) {
          setPlaybackEnabled(false, false);
          status(
            "已连续确认媒体120秒无进度，已暂停；请检查播放器后继续，不会按完成翻页",
          );
        } else if (current.buffering) status("媒体正在缓冲，等待播放进度…");
        else if (current.progressAt && Date.now() - current.progressAt < 8000)
          status("正在播放；结束后自动继续");
        return;
      }
      active = null;
    }
    const nextVideo = available.find((video) => !video.paused) || available[0];
    if (nextVideo) {
      readyToAdvanceSince = 0;
      if (firstOnly && Date.now() - lastArrival < firstPlayerWait) return;
      if (firstOnly) firstPlaybackTask = nextVideo;
      active = nextVideo.id;
      nextVideo.playAttempts = (nextVideo.playAttempts || 0) + 1;
      nextVideo.lastPlayAttemptAt = Date.now();
      status("已识别播放器，正在启动播放…", "media_starting");
      tell(nextVideo, "PLAY");
      return;
    }

    const quizPending = pendingQuizFrame(chapterQuizComplete);
    const cardsReady = studyCardsReady();
    if (
      document.readyState === "loading" ||
      !cardsReady ||
      studyContentLoading() ||
      unfinished ||
      quizPending
    ) {
      readyToAdvanceSince = 0;
      status(
        unfinished
          ? "当前页仍有未完成的任务点"
          : quizPending
            ? "正在等待当前页的测验区域加载…"
            : "正在等待当前页内容加载…",
        unfinished ? "task_pending" : "loading",
      );
      return;
    }
    const videosDone =
      markedComplete || (sawEnd && (firstOnly ? first?.ended : allFinished()));
    const videoPending = unfinishedVideoOnPage(completedFrames);
    const markedTaskComplete =
      chapterQuizComplete ||
      Boolean(quizOutcomeOnPage) ||
      videosDone ||
      liveTasks.length > 0 ||
      (!videoPending && hasCurrentTaskCompletion());
    const noTask =
      tasklessCard ||
      (!videoPending &&
        (markedTaskComplete ||
          materialDetected() ||
          nonTaskPageDetected() ||
          loadedStudyContent()));
    if (
      (!videosDone && !noTask) ||
      (!tasklessCard && !firstOnly && videoPending)
    ) {
      readyToAdvanceSince = 0;
      if (videoPending)
        status("已识别媒体任务，正在等待播放器加载…", "loading");
      return;
    }
    const now = Date.now();
    // Keep a longer settling period for pages inferred to be taskless from layout or prose.
    const confirmedComplete = cardsReady && !videoPending && markedTaskComplete;
    const evidence = confirmedComplete
      ? "complete"
      : cardsReady && tasklessCard
        ? "cards"
        : "inferred";
    if (!readyToAdvanceSince || advanceEvidence !== evidence) {
      advanceEvidence = evidence;
      readyToAdvanceSince = now;
      if (confirmedComplete || tasklessCard)
        status("当前页无未完成任务点，准备进入下一页…", "task_ready");
    }
    const stabilityDelay = confirmedComplete
      ? 550
      : evidence === "cards"
        ? 850
        : 8000;
    const arrivalDelay = confirmedComplete
      ? 1100
      : evidence === "cards"
        ? 1750
        : 8000;
    const deadline = Math.max(
      readyToAdvanceSince + stabilityDelay,
      pageArrived + arrivalDelay,
    );
    if (now < deadline) {
      reassessNavigationAt(deadline);
      return;
    }
    const next = findNext(true);
    if (!next || findAdvanceConfirmation()) return;
    navigate(
      next,
      videosDone
        ? "当前页视频已完成，正在进入下一页…"
        : "当前页没有待处理任务，正在进入下一页…",
    );
  }

  function mediaProgressState(previous, data, now = Date.now()) {
    const time = Number(data.currentTime);
    const valid = Number.isFinite(time) && time >= 0;
    const reference = Number.isFinite(previous?.progressTime)
      ? previous.progressTime
      : Number(previous?.currentTime);
    // Accumulate small increments against the last confirmed position, not the previous report.
    const progressed =
      valid && Number.isFinite(reference) && time > reference + 0.02;
    const discontinuity =
      !previous ||
      now - previous.seen > 8000 ||
      !valid ||
      time < Number(previous.currentTime) - 0.25 ||
      previous.paused !== data.paused ||
      previous.questionOpen ||
      data.questionOpen ||
      previous.manualPaused ||
      data.manualPaused ||
      previous.ended ||
      data.ended;
    const reset = discontinuity || progressed;
    return {
      playAttempts: reset ? 0 : previous?.playAttempts || 0,
      progressAt: progressed ? now : previous?.progressAt || 0,
      progressTime: reset
        ? valid
          ? time
          : null
        : (previous?.progressTime ?? (valid ? time : null)),
      stallSince: reset ? now : (previous?.stallSince ?? now),
      stallReports: reset ? 0 : (previous?.stallReports || 0) + 1,
    };
  }

  function mediaStalled(record, now = Date.now()) {
    // Missing reports and suspended tabs are unknown, never proof that a player is stuck.
    if (
      !record ||
      record.paused ||
      record.ended ||
      record.manualPaused ||
      record.questionOpen ||
      now - record.seen > 8000 ||
      !Number.isFinite(record.stallSince) ||
      record.stallReports < 6
    )
      return false;
    return now - record.stallSince >= 120000;
  }

  function receive(data, source, origin) {
    if (!isTop) return;
    if (!scanningLocalPage) syncPage();
    if (data.type === "SUBMISSION_PHASE") {
      const target = quizRun?.fillTarget;
      if (
        target?.source === source &&
        target.origin === origin &&
        executorOwned() &&
        ["validation", "validated", "submission", "accepted"].includes(
          data.phase,
        )
      )
        saveSubmissionPhase(data.phase);
      return;
    }
    if (data.type === "HELLO") {
      post(source, origin, playbackConfig());
      return;
    }
    if (data.type === "PAGE_STATE") {
      const frame = {
        source,
        origin,
        quiz: data.quiz === true,
        material: data.material === true,
        materialTitle: normalizeStudyTitle(data.materialTitle),
        materialToken:
          data.material === true ? materialFrameToken(source) : null,
        questionCount: Number(data.questionCount) || 0,
        seen: Date.now(),
      };
      quizFrames.set(source, frame);
      if (captureSession?.discovering && data.requestId === captureSession.id) {
        captureSession.discovered.set(source, frame);
      }
      if (!scanningLocalPage) choose();
      return;
    }
    if (data.type === "QUIZ_RPC_RESULT") {
      const rpc = quizRPCs.get(data.requestId);
      if (!rpc || rpc.source !== source || rpc.origin !== origin) return;
      quizRPCs.delete(data.requestId);
      clearTimeout(rpc.timer);
      if (data.error)
        rpc.reject(
          Object.assign(
            new Error(String(data.error).slice(0, 200)),
            data.logCode === "practice_manual"
              ? { logCode: "practice_manual" }
              : {},
          ),
        );
      else rpc.resolve(data.result);
      return;
    }
    if (data.type === "QUIZ_SELECTION") {
      const run = quizRun;
      const target = run?.fillTarget;
      const preview = run?.preview;
      const selection = data.selection;
      if (
        !target ||
        target.source !== source ||
        target.origin !== origin ||
        run.id !== data.runId ||
        !preview ||
        !Array.isArray(selection?.choices)
      )
        return;
      const index = preview.questions.findIndex(
        (question) => question.id === selection.id,
      );
      if (index < 0) return;
      preview.selections ||= [];
      preview.selections[index] = {
        id: selection.id,
        choices:
          preview.questions[index].kind === "fill"
            ? selection.choices.map((value) => String(value))
            : selection.choices.map(normalizeChoice),
      };
      renderQuizAnswers(preview);
      return;
    }
    if (data.type === "CAPTURE_RESULT") {
      captureReply(data, source);
      return;
    }
    if (data.type === "VIDEO_REMOVED" && typeof data.id === "string") {
      const record = remoteVideos.get(data.id);
      if (!record || record.source !== source || record.origin !== origin)
        return;
      remoteVideos.delete(data.id);
      if (active === data.id) active = null;
      if (!scanningLocalPage) {
        choose();
        renderPlaybackRate();
      }
      return;
    }
    if (data.type === "VIDEO" && typeof data.id === "string") {
      const previous = remoteVideos.get(data.id);
      if (
        previous &&
        (previous.source !== source || previous.origin !== origin)
      )
        return;
      if (!previous) lastArrival = Date.now();
      if (data.kind !== "launcher") {
        // A lazy player's launch button is replaced by its real video after startup.
        for (const [id, item] of remoteVideos) {
          if (
            item.kind === "launcher" &&
            item.source === source &&
            item.group === data.group
          ) {
            remoteVideos.delete(id);
            if (active === id) active = null;
          }
        }
      }
      const now = Date.now();
      remoteVideos.set(data.id, {
        ...previous,
        ...data,
        ...mediaProgressState(previous, data, now),
        source,
        origin,
        seen: now,
        stateRequestAt: null,
        eligible: previous?.eligible || Boolean(data.visible),
      });
      // Reloading on the final video frame must still allow continuation without a new ended event.
      if (
        data.kind !== "launcher" &&
        data.visible &&
        data.ended &&
        !previous?.ended
      ) {
        sawEnd = true;
        if (active === data.id) active = null;
      }
      if (!scanningLocalPage) {
        choose();
        renderPlaybackRate();
      }
    } else if (data.type === "ENDED") {
      const video = remoteVideos.get(data.id);
      if (!video || video.source !== source || !data.ended) return;
      video.ended = true;
      if (active === data.id) {
        active = null;
        sawEnd = true;
        choose();
      }
      renderPlaybackRate();
    } else if (data.type === "VIDEO_QUESTION") {
      const video = remoteVideos.get(data.id);
      if (!video || video.source !== source || active !== data.id || !enabled)
        return;
      if (data.phase === "rollback") {
        refreshAfterVideoRollback(data, video);
        return;
      }
      const messages = {
        selecting: "视频弹题正在按设置间隔填写…",
        "before-submit": "视频弹题填写已核对，按设置等待提交…",
        capturing: "正在截取视频多选题…",
        requesting: "视频多选题截图正在请求 AI 作答…",
        submitted: "视频弹题已提交，正在等待反馈",
        retrying: "平台判错，已换一个选项提交",
        closed: "视频弹题已关闭，继续当前视频",
        unmatched: "无法确认题目或选项，请手动处理视频弹题",
        "no-options": "没有识别到两项可用的视频弹题选项，请手动处理",
        "selection-unverified": "未确认视频弹题选项已选中，请手动处理",
        manual: "视频弹题等待手动处理",
        uncertain: "AI 未确认视频弹题答案，请手动处理",
        "api-error": "视频弹题 API 请求失败，请手动处理",
        "image-required": "这道视频弹题需要支持图片的模型",
        wrong: "视频弹题判错，请在弹窗手动选择并提交",
        waiting: "视频弹题等待反馈，请检查播放器",
      };
      if (messages[data.phase]) status(messages[data.phase]);
    } else if (data.type === "PLAY_RESULT") {
      const video = remoteVideos.get(data.id);
      if (!video || video.source !== source || active !== data.id) return;
      if (data.result === "playing") status("已启动播放器，正在确认播放进度…");
      if (data.result === "paused") status("播放器启动后仍暂停，准备重试…");
      if (data.result === "starting") status("已点击播放按钮，正在加载视频…");
      if (data.result === "muted") status("已静音启动，正在确认播放进度…");
      if (data.result === "blocked") {
        status("浏览器阻止自动播放：请手动点击播放器播放");
      }
    }
  }

  function report(id, video) {
    // preload="none" may leave duration/metadata empty until the first play request.
    send({
      type: "VIDEO",
      id,
      kind: video.tagName === "AUDIO" ? "audio" : "video",
      group: groupFor(video),
      order: playerOrder.get(video),
      mediaTitle:
        studyResourceTitle(video) || studyResourceTitle(playerRoot(video)),
      visible: mediaVisible(video),
      ready: !video.error,
      ended: video.ended,
      paused: video.paused,
      currentTime: Number(video.currentTime) || 0,
      duration:
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : null,
      actualPlaybackRate: Number(video.playbackRate),
      targetPlaybackRate: playbackRate,
      buffering: !video.paused && video.readyState < 3,
      manualPaused: manualPausedVideos.has(video),
      questionOpen: [...document.querySelectorAll(videoQuizBoxSelector)].some(
        visible,
      ),
      userStarted: Boolean(video.dataset.cxUserStarted === "true"),
      taskCompleted: videoTaskCompleted(video),
    });
  }

  async function command(data) {
    if (data.type === "CONFIG") {
      if (!enabled && data.enabled) manualPausedVideos = new WeakSet();
      frameConsent = data.consentAccepted === true;
      frameLease = data.lease || null;
      enabled =
        Boolean(data.enabled) && localFeaturesAllowed() && executorOwned();
      mutePlayback = data.mutePlayback !== false;
      playbackRate = normalizePlaybackRate(data.playbackRate);
      for (const video of localVideos.values()) applyVideoPlaybackRate(video);
      videoQuizTiming = quizTiming(data.videoQuizTiming || {});
      changeVideoQuizConfig(
        ["automatic", "copy"].includes(data.videoQuizMode)
          ? data.videoQuizMode
          : "video",
        Number(data.videoQuizGeneration) || 0,
      );
      if (!enabled) cancelVideoQuestion();
      return;
    }
    if (data.type === "REPORT_PLAYBACK_STATE") {
      scan();
      return;
    }
    if (
      data.type === "REFRESH_QUESTIONS" &&
      typeof data.requestId === "string"
    ) {
      enabled = false;
      reportPageState(data.requestId);
      return;
    }
    if (data.type !== "PAUSE" && !localFeaturesAllowed()) return;
    if (
      ["PLAY", "QUIZ_RPC"].includes(data.type) &&
      data.action !== "release" &&
      !executorOwned()
    )
      return;
    if (data.type === "QUIZ_RPC" && typeof data.requestId === "string") {
      try {
        const result = await workerQuiz(data.action, data.payload || {});
        send({ type: "QUIZ_RPC_RESULT", requestId: data.requestId, result });
      } catch (error) {
        send({
          type: "QUIZ_RPC_RESULT",
          requestId: data.requestId,
          error: error.message,
          logCode: error.logCode,
        });
      }
      return;
    }
    if (
      data.type === "CAPTURE_QUESTIONS" &&
      typeof data.requestId === "string"
    ) {
      try {
        const result = await captureQuestions();
        send({ type: "CAPTURE_RESULT", requestId: data.requestId, ...result });
      } catch (error) {
        send({
          type: "CAPTURE_RESULT",
          requestId: data.requestId,
          error: error.message,
        });
      }
      return;
    }
    const launcher = localLaunchers.get(data.id);
    if (launcher && data.type === "PLAY" && enabled) {
      clickLauncher(launcher);
      send({ type: "PLAY_RESULT", id: data.id, result: "starting" });
      return;
    }
    const video = localVideos.get(data.id);
    if (!video) return;
    if (data.type === "PAUSE") {
      if (localActiveVideo === video) {
        cancelVideoQuestion();
        localActiveVideo = null;
      }
      video.pause();
      report(data.id, video);
      return;
    }
    if (
      data.type !== "PLAY" ||
      !enabled ||
      video.ended ||
      manualPausedVideos.has(video) ||
      [...document.querySelectorAll(videoQuizBoxSelector)].some(visible)
    )
      return;
    localActiveVideo = video;
    // A running player must never be reinitialized by clicking its start control.
    // This is especially important after background timer/report throttling.
    applyVideoPlaybackRate(video);
    if (video.paused) clickLauncher(launchButton(video));
    applyVideoPlaybackRate(video);
    try {
      if (video.paused) await video.play();
      applyVideoPlaybackRate(video);
      if (!enabled) {
        video.pause();
        return;
      }
      send({
        type: "PLAY_RESULT",
        id: data.id,
        result: video.paused ? "paused" : "playing",
      });
    } catch (error) {
      if (!enabled) return;
      // Browser autoplay restrictions often allow muted playback.
      if (error.name !== "NotAllowedError") {
        send({ type: "PLAY_RESULT", id: data.id, result: "blocked" });
        return;
      }
      if (!mutePlayback || video.tagName === "AUDIO") {
        send({ type: "PLAY_RESULT", id: data.id, result: "blocked" });
        return;
      }
      const oldMuted = video.muted;
      video.muted = true;
      try {
        await video.play();
        applyVideoPlaybackRate(video);
        if (!enabled) {
          video.pause();
          return;
        }
        send({
          type: "PLAY_RESULT",
          id: data.id,
          result: video.paused ? "paused" : "muted",
        });
      } catch {
        video.muted = oldMuted;
        send({ type: "PLAY_RESULT", id: data.id, result: "blocked" });
      }
    }
  }

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!validOrigin(event.origin) || !data || data.channel !== CHANNEL) return;
    if (isTop) receive(data, event.source, event.origin);
    else if (event.source === window.top) {
      if (data.type === "CONFIG" || data.type === "REFRESH_QUESTIONS") {
        controllerOrigin = event.origin;
        configured = true;
      }
      if (configured && event.origin === controllerOrigin) command(data);
    }
  });

  // Only trusted user controls create a manual pause; media pause events alone
  // also fire for platform interruptions and must remain recoverable.
  const noteUserPlaybackIntent = (event) => {
    if (!event.isTrusted || !enabled || !event.target?.closest) return;
    const keyboard = event.type === "keydown";
    if (
      keyboard &&
      ![" ", "k", "K", "MediaPlayPause", "Enter"].includes(event.key)
    )
      return;
    if (event.target.closest('input,textarea,[contenteditable="true"]')) return;
    const control = event.target.closest(
      ".vjs-play-control,.vjs-big-play-button,[data-play-toggle],video,audio",
    );
    if (!control) return;
    const root = playerRoot(control);
    const video = ["VIDEO", "AUDIO"].includes(control.tagName)
      ? control
      : root?.querySelector(mediaElementSelector);
    if (!video) return;
    if (!video.paused) {
      manualPausedVideos.add(video);
      delete video.dataset.cxUserStarted;
    } else {
      manualPausedVideos.delete(video);
      video.dataset.cxUserStarted = "true";
    }
  };
  document.addEventListener("pointerdown", noteUserPlaybackIntent, true);
  document.addEventListener("keydown", noteUserPlaybackIntent, true);

  function scan() {
    if (scanningLocalPage) return;
    if (isTop) syncPage();
    if (!isTop) {
      // HELLO contains no course/user data. Only an active course controller responds.
      if (controllerOrigin)
        post(window.top, controllerOrigin, { type: "HELLO" });
      else window.top.postMessage({ channel: CHANNEL, type: "HELLO" }, "*");
    }
    if (!configured) return;
    let quiz;
    // The controller receives its own reports synchronously. Choose once after the complete scan.
    scanningLocalPage = isTop;
    try {
      const players = [...document.querySelectorAll(playerOrderSelector)];
      players.forEach((element, index) => playerOrder.set(element, index));
      quiz = reportPageState();
      scanPlayers(players);
    } finally {
      scanningLocalPage = false;
    }
    if (isTop) {
      choose(quiz);
      refreshStudyContext(quiz);
    }
  }

  function scanPlayers(players) {
    for (const [id, video] of localVideos) {
      if (!video.isConnected) {
        localVideos.delete(id);
        send({ type: "VIDEO_REMOVED", id });
      }
    }
    for (const video of players) {
      if (!video.matches(mediaElementSelector)) continue;
      if (video.tagName === "AUDIO" && !usableAudio(video)) continue;
      let entry = [...localVideos].find(([, element]) => element === video);
      if (!entry) {
        const id = prefix + "-" + ++sequence;
        localVideos.set(id, video);
        video.addEventListener("ended", () => {
          if (video.ended) send({ type: "ENDED", id, ended: true });
        });
        // Manual pause remains paused until the user resumes it.
        for (const event of [
          "loadedmetadata",
          "durationchange",
          "ratechange",
          "canplay",
          "timeupdate",
        ])
          video.addEventListener(event, () => applyVideoPlaybackRate(video));
        for (const event of ["loadstart", "emptied", "play"])
          video.addEventListener(event, () => {
            resetMediaRateState(video);
            applyVideoPlaybackRate(video);
          });
        video.addEventListener("playing", () => {
          manualPausedVideos.delete(video);
          if (enabled) localActiveVideo = video;
          applyVideoPlaybackRate(video);
          report(id, video);
        });
        video.addEventListener("pause", () => report(id, video));
        // Native media events continue to supply state independently of polling timers.
        let lastProgressReport = 0;
        for (const event of ["timeupdate", "waiting", "stalled", "canplay"])
          video.addEventListener(event, () => {
            const now = Date.now();
            if (now - lastProgressReport < 1000) return;
            lastProgressReport = now;
            report(id, video);
          });
        entry = [id, video];
      }
      applyVideoPlaybackRate(video);
      report(entry[0], video);
    }
    // Some players create their <video> only after the central start button is clicked.
    for (const [id, button] of localLaunchers) {
      const root = playerRoot(button);
      if (!button.isConnected || hasPlayableMedia(root)) {
        localLaunchers.delete(id);
        send({ type: "VIDEO_REMOVED", id });
      }
    }
    for (const button of players) {
      if (!button.matches(PLAY_BUTTONS)) continue;
      const root = playerRoot(button);
      if (!visible(button) || hasPlayableMedia(root)) continue;
      let entry = [...localLaunchers].find(([, element]) => element === button);
      if (!entry) {
        const id = prefix + "-launcher-" + ++sequence;
        localLaunchers.set(id, button);
        entry = [id, button];
      }
      send({
        type: "VIDEO",
        id: entry[0],
        kind: "launcher",
        group: groupFor(button),
        order: playerOrder.get(button),
        mediaTitle: studyResourceTitle(playerRoot(button)),
        ready: true,
        visible: true,
        paused: true,
        ended: false,
        taskCompleted: videoTaskCompleted(button),
      });
    }
  }

  function installControlStyles(host) {
    const root = host.shadowRoot;
    if (!root || root.querySelector("style[data-kh-controls]")) return;
    const style = document.createElement("style");
    style.dataset.khControls = "true";
    style.textContent = `
      :host input:is([type="checkbox"],[type="radio"]){appearance:auto!important;width:16px!important;height:16px!important;min-width:16px!important;max-width:16px!important;min-height:16px!important;max-height:16px!important;padding:0!important;margin:0!important;flex:0 0 16px;accent-color:#087864;vertical-align:middle;box-shadow:none!important;cursor:pointer}
      :host label:has(>input:is([type="checkbox"],[type="radio"])){display:flex!important;align-items:center;gap:8px;min-height:36px;line-height:1.5;cursor:pointer}
      :host :is(button,select,input,textarea,a[role="button"]){box-sizing:border-box;font-family:inherit;font-size:13px}
      :host :is(button,a[role="button"]){min-height:36px;border-radius:9px;line-height:1.4}
      :host :is(input:not([type="checkbox"]):not([type="radio"]),select,textarea){border-radius:8px;padding:8px 10px;border:1px solid #b5c8c0;max-width:100%;color:#163c32;background:#fff}
      :host textarea{resize:vertical;line-height:1.6}
      :host :is(button,a,summary,select,input,textarea):focus-visible{outline:3px solid #c08d32;outline-offset:2px}
      :host .settings{width:min(460px,calc(100vw - 32px));max-height:calc(100dvh - 32px);padding:20px;line-height:1.6}
      :host .settings h2{font-size:19px;margin:0 0 12px}
      :host .settings :is(p,label){font-size:13px}
      :host .settings .hint{font-size:12px;color:#557166}
      :host .settings details{background:#f5f9f7;border:1px solid #d9e6df;border-radius:10px;padding:10px 12px;margin-top:8px}
      :host .settings details>summary{font-size:13px;cursor:pointer}
      :host .settings details>label{margin-top:10px}
      :host .kh-feedback-header{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:8px}
      :host .kh-feedback-header h2{margin:0}
      :host #kh-feedback-close{background:transparent;color:#557166;border-color:transparent;font-size:20px;min-width:36px;padding:0}
      :host #kh-feedback label{margin:10px 0}
      :host #kh-feedback-send{width:100%;margin-top:12px;font-weight:650;min-height:42px}
      :host #kh-feedback-preview{white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;font-size:11px;background:#fff;padding:8px;border-radius:8px}
      :host #kh-feedback-state{margin:12px 0 0;white-space:pre-wrap}
      :host #kh-feedback-history{display:block;margin:8px auto 0;background:transparent;color:#087864;border-color:transparent}
      :host .kh-feedback-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
      :host #kh-feedback-items article{border-top:1px solid #d9e6df;padding:12px 0;font-size:13px;overflow-wrap:anywhere;white-space:pre-wrap}
      :host .kh-basic-note{background:#eef6f2;padding:10px 12px;border-radius:10px;color:#315b48}
      :host #kh-advanced-settings .label-grid{grid-template-columns:1fr}
      :host .panel-actions #panel-feedback{grid-column:1/-1;background:transparent;border-color:transparent}
      @media(max-width:420px){:host .settings{padding:16px;inset:auto 16px 16px 16px!important;width:auto!important}:host .settings-nav{top:-16px}:host .label-grid{grid-template-columns:1fr}}
      @media(prefers-reduced-motion:reduce){:host *{scroll-behavior:auto!important}}
    `;
    root.append(style);
  }

  function startAdaptiveDock(host) {
    installControlStyles(host);
    if (!host.setAttribute) return;
    const selectedRow =
      '.posCatalog_select,.catalog_select,[aria-current="true"],[aria-current="page"]';
    let resizeTimer = null;
    const update = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const groups = [];
      const current =
        new URL(location.href).searchParams.get("chapterId") ||
        new URL(location.href).searchParams.get("chapterid");
      let documents = 0;
      function visit(
        doc,
        offsetX = 0,
        offsetY = 0,
        scaleX = 1,
        scaleY = 1,
        depth = 0,
      ) {
        if (++documents > 64) return;
        const candidates = new Map();
        const rectFor = (element) => {
          const rect = element.getBoundingClientRect();
          return {
            left: offsetX + rect.left * scaleX,
            top: offsetY + rect.top * scaleY,
            width: rect.width * scaleX,
            height: rect.height * scaleY,
            right: offsetX + rect.right * scaleX,
            bottom: offsetY + rect.bottom * scaleY,
          };
        };
        for (const row of [...doc.querySelectorAll(chapterRowSelector)].slice(
          0,
          600,
        )) {
          const id = chapterId(row);
          if (!id || !visible(row)) continue;
          const rowRect = rectFor(row);
          if (
            rowRect.bottom <= 0 ||
            rowRect.top >= height ||
            rowRect.right <= 0 ||
            rowRect.left >= width
          )
            continue;
          for (
            let container = row, level = 0;
            container && level < 9;
            container = container.parentElement, level++
          ) {
            if (
              container === host ||
              container === doc.documentElement ||
              (!depth && container === doc.body)
            )
              break;
            if (!visible(container)) continue;
            const rect = rectFor(container);
            if (
              rect.width < 90 ||
              rect.width > Math.min(620, width * 0.85) ||
              rect.height < 120 ||
              rect.bottom <= 0 ||
              rect.top >= height
            )
              continue;
            const center = rect.left + rect.width / 2;
            const side =
              center < width * 0.42
                ? "left"
                : center > width * 0.58
                  ? "right"
                  : null;
            if (!side) continue;
            const group = candidates.get(container) || {
              side,
              ids: new Set(),
              selected: false,
              rect,
              named:
                /catalog|chapter.*(?:list|menu)|(?:list|menu).*chapter/i.test(
                  container.id + " " + container.className,
                ),
            };
            group.ids.add(id);
            group.selected ||= row.matches(selectedRow) || id === current;
            candidates.set(container, group);
          }
        }
        for (const group of candidates.values())
          if (group.ids.size >= 2 || group.named) groups.push(group);
        if (depth >= 6) return;
        for (const frame of doc.querySelectorAll("iframe")) {
          if (!visible(frame)) continue;
          const rect = rectFor(frame);
          if (
            rect.bottom <= 0 ||
            rect.top >= height ||
            rect.right <= 0 ||
            rect.left >= width
          )
            continue;
          try {
            if (frame.contentDocument)
              visit(
                frame.contentDocument,
                rect.left,
                rect.top,
                (scaleX * frame.getBoundingClientRect().width) /
                  (frame.offsetWidth ||
                    frame.getBoundingClientRect().width ||
                    1),
                (scaleY * frame.getBoundingClientRect().height) /
                  (frame.offsetHeight ||
                    frame.getBoundingClientRect().height ||
                    1),
                depth + 1,
              );
          } catch {
            /* A cross-origin frame cannot expose its directory layout. */
          }
        }
      }
      visit(document);
      groups.sort(
        (a, b) =>
          b.ids.size * 10 +
          Number(b.selected) * 5 +
          b.rect.height / 1000 -
          (a.ids.size * 10 + Number(a.selected) * 5 + a.rect.height / 1000),
      );
      const side = groups[0]?.side === "left" ? "right" : "left";
      host.setAttribute("data-dock", side);
      host.style.left = side === "left" ? "18px" : "auto";
      host.style.right = side === "right" ? "18px" : "auto";
    };
    update();
    // Geometry can change without a new page: directory collapse, iframe load and responsive layout.
    // A bounded poll avoids rescanning the chapter tree for every answer/editor DOM mutation.
    setInterval(update, 1200);
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(update, 150);
    });
  }

  if (controllerPage) {
    const host = document.createElement("div");
    host.style.cssText =
      "position:fixed;left:18px;bottom:22px;z-index:2147483647";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host {
          --ink:#162a34; --muted:#49606b; --accent:#006550; --accent-hover:#004b3c;
          --surface:#fff; --wash:#f3f8f6; --line:#d1e0db; --focus:#087860;
          font:14px/1.5 "Instrument Sans","Microsoft YaHei",system-ui,sans-serif;
          color:var(--ink); color-scheme:light;
        }
        *,*::before,*::after{box-sizing:border-box}
        [hidden]{display:none!important}
        .panel{width:min(326px,calc(100vw - 36px));background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 32px #12292626;overflow:hidden}
        .panel[data-collapsed="true"]{width:min(282px,calc(100vw - 36px))}
        .panel-header{display:flex;align-items:center;justify-content:space-between;gap:10px}
        .panel > .panel-header{padding:11px 12px;border-bottom:1px solid var(--line);background:var(--wash)}
        .panel-ident{display:flex;align-items:center;gap:8px;min-width:0}
        .panel-ident strong{white-space:nowrap;font-size:15px;letter-spacing:.02em}
        .panel-mode,.hint,.panel-version{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
        .panel-version{font-variant-numeric:tabular-nums;white-space:nowrap}
        .panel[data-collapsed="true"] .panel-version{display:none}
        .panel-tools{display:flex;align-items:center;gap:5px}
        .panel-tools button{min-height:32px;padding:4px 8px;font-size:12px}
        #panel-main{padding:12px}
        .panel-context{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 8px;margin-top:8px}
        .panel-current{padding:10px 12px 0}
        .panel[data-collapsed="true"] .panel-current{padding-bottom:10px}
        .panel-current p{margin:0}
        .panel-current-label{font-size:11px;color:var(--muted)}
        #panel-chapter,#panel-resource{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
        #panel-chapter{font-size:14px;font-weight:650}
        #panel-resource{min-height:18px;color:var(--muted)}
        #license-summary{justify-self:start;padding:0;border:0;background:transparent;color:var(--muted);text-align:left;font-size:12px;min-height:22px}
        #license-summary:hover{text-decoration:underline;color:var(--accent)}
        .purchase-link{color:var(--accent);font-size:12px;font-weight:600;text-decoration:underline;text-underline-offset:3px;width:max-content}
        .purchase-link:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
        .panel-task{display:flex;align-items:flex-start;gap:7px;margin-top:7px;padding:6px 8px;background:var(--wash);border:1px solid var(--line);border-radius:10px}
        .state-dot{flex:none;width:7px;height:7px;margin-top:6px;border-radius:50%;background:#6a7d87}
        .panel-task[data-state="running"] .state-dot{background:#008264}
        .panel-task[data-state="attention"] .state-dot{background:#a86014}
        #panel-status{flex:1;margin:0;color:var(--ink);min-width:0;line-height:1.5}
        #panel-log{min-height:24px;padding:1px 4px;font-size:11px;white-space:nowrap;background:transparent;color:var(--accent)}
        #panel-log:hover{background:#e4f0ec}
        .media-progress{margin-top:6px}
        .media-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
        .media-progress progress{display:block;width:100%;height:6px;margin:5px 0 0;appearance:none;border:none;border-radius:8px;background:#e4eeea;overflow:hidden}
        progress::-webkit-progress-bar{background:#e4eeea}
        progress::-moz-progress-bar{background:var(--accent);border-radius:8px}
        progress::-webkit-progress-value{background:var(--accent);border-radius:8px}
        .actions.panel-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px}
        .panel-actions #playback{grid-column:1/-1;font-weight:650;min-height:40px}
        .panel-actions .secondary{padding-inline:5px}
        .panel-support{margin-top:5px;font-size:12px}
        .panel-support .actions{gap:5px;margin-top:6px}
        .panel-support button{padding:4px 7px;font-size:12px}
        .panel-extras button{width:100%;margin-top:6px}
        p{margin:6px 0 10px;font-size:12px;overflow-wrap:anywhere}
        button,a[role="button"]{cursor:pointer;font:inherit}
        button{background:var(--accent);color:#fff;border:1px solid transparent;border-radius:8px;min-height:34px;padding:6px 10px}
        button:hover:not(:disabled){background:var(--accent-hover)}
        button.secondary{background:var(--wash);color:var(--accent);border-color:var(--line)}
        button.secondary:hover:not(:disabled){background:#e4f0ec}
        button:disabled{opacity:.58;cursor:default}
        :is(button,a,summary,select,input):focus-visible{outline:2px solid var(--focus);outline-offset:2px}
        .actions{display:flex;gap:8px;flex-wrap:wrap}
        .capture,.settings{position:fixed;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:0 14px 44px #15362b30;overflow:auto;overscroll-behavior:contain}
        .capture{inset:16px auto auto 16px;width:min(384px,calc(100vw - 32px));padding:16px;max-height:calc(100dvh - 32px);z-index:1}
        .settings{inset:auto auto 22px 18px;width:min(488px,calc(100vw - 36px));max-height:min(720px,calc(100dvh - 44px));padding:16px;z-index:2}
        :host([data-dock="right"]) .capture{left:auto;right:16px}
        :host([data-dock="right"]) .settings{left:auto;right:18px}
        .settings .panel-header h2{margin:0;font-size:21px}
        .settings h3{margin:0 0 4px;font-size:14px;color:var(--ink)}
        .settings-form{min-width:0}
        .settings-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;position:sticky;top:-16px;background:var(--surface);z-index:2;padding:10px 0}
        .settings-nav button{font-size:12px;padding:5px 3px;white-space:nowrap}
        .settings-nav button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}
        #settings-scope-note{margin:2px 0 12px}
        .settings-group{display:grid;gap:8px;border-top:1px solid var(--line);padding:12px 0}
        .settings-group p{margin:0}
        .settings label{display:grid;gap:4px;font-size:13px}
        .settings :is(input,select){width:100%;min-width:0;max-width:100%;min-height:36px;padding:6px 8px;color:inherit;background:#fff;border:1px solid #aabfb6;border-radius:7px;font:inherit}
        .settings .actions{position:sticky;bottom:-16px;z-index:2;background:var(--surface);border-top:1px solid var(--line);padding:10px 0 8px}
        #kh-logs h2{margin:0 0 12px;font-size:20px}
        .log-guide{background:var(--wash);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
        .log-guide p{margin:4px 0 0}
        .log-tools{display:flex;flex-wrap:wrap;align-items:end;gap:8px 16px;margin:12px 0}
        .log-tools label:has(input){display:flex;align-items:center;gap:5px;min-height:36px}
        .log-tools input[type="checkbox"]{width:16px;height:16px;min-height:0;margin:0;accent-color:var(--accent)}
        #kh-log-list{max-height:min(300px,42dvh);overflow:auto;overscroll-behavior:contain;font-size:12px}
        .log-entry{padding:8px 0;border-top:1px solid var(--line)}
        .log-entry time{display:block;margin:0 0 2px;color:var(--muted);font-variant-numeric:tabular-nums}
        .log-entry p{margin:2px 0 0}
        .log-entry[data-level="warn"] strong{color:#765018}
        .log-entry[data-level="error"] strong{color:#a82c34}
        .settings .model-actions{display:grid;gap:6px;justify-items:start}
        .settings details{padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--wash)}
        .settings details[open] > label{margin-top:8px}
        summary{cursor:pointer;color:var(--accent);font-weight:600}
        #api-feedback{margin:4px 0;color:var(--muted);white-space:pre-wrap}
        .label-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .capture header{display:flex;gap:6px;align-items:center;flex-wrap:wrap;position:sticky;top:-16px;background:var(--surface);padding:8px 0;z-index:1}
        .capture header strong{flex-basis:100%;font-size:15px}
        .capture header button{font-size:12px;padding:5px 8px}
        .capture details{border-top:1px solid var(--line);padding-top:8px;margin-top:8px}
        .capture figure{margin:16px 0}
        .capture img{display:block;max-width:100%;height:auto;border:1px solid var(--line);cursor:copy}
        .capture p{white-space:pre-wrap}
        .capture img.copied,.capture img:focus-visible{outline:3px solid var(--focus)}
        .capture img[aria-busy="true"]{cursor:progress}
        .capture figcaption{margin-bottom:8px;font-size:13px;color:var(--accent)}
        @media(max-width:480px){
          .panel{width:min(304px,calc(100vw - 36px))}
          .settings{left:10px;right:auto;bottom:10px;width:calc(100vw - 20px);max-height:calc(100dvh - 20px);padding:12px}
          :host([data-dock="right"]) .settings{left:auto;right:10px}
          .settings-nav{top:-12px}
          .settings .actions{bottom:-12px}
        }
        @media(max-width:360px){.label-grid{grid-template-columns:1fr}}
        @media(max-width:760px){.capture{inset:auto auto 10px 10px;width:min(352px,calc(100vw - 32px));max-height:42dvh}:host([data-dock="right"]) .capture{left:auto;right:10px}}
      </style>
      <section class="panel" aria-label="课航超星助手">
        <div class="panel-header">
          <div class="panel-ident"><strong>课航超星助手</strong><span class="panel-version">v${scriptVersion}</span></div>
          <div class="panel-tools">
            <button id="api-settings" class="secondary" type="button" aria-haspopup="dialog">设置</button>
            <button id="panel-toggle" class="secondary" type="button" aria-expanded="true" aria-controls="panel-main">收起</button>
          </div>
        </div>
        <div class="panel-current" aria-label="当前学习">
          <p class="panel-current-label">当前学习</p>
          <p id="panel-chapter"></p>
          <p id="panel-resource"></p>
          <div class="media-progress" id="media-progress" hidden>
            <div class="media-meta"><span id="media-time"></span><span id="playback-rate-state"></span></div>
            <progress id="media-position" aria-label="当前媒体播放进度" max="100" value="0"></progress>
          </div>
          <div class="panel-task">
            <span class="state-dot" aria-hidden="true"></span>
            <p id="panel-status" role="status"></p>
            <button id="panel-log" type="button" aria-haspopup="dialog">运行日志</button>
          </div>
        </div>
        <div id="panel-main">
          <div class="actions panel-actions">
            <button id="playback" type="button"></button>
            <button id="panel-review" type="button" class="secondary">题库</button><button id="panel-trial" type="button" class="secondary">免费 AI</button>
            <button id="capture" type="button" class="secondary">截图复制</button>
          </div>
          <div class="panel-context">
            <span id="panel-mode" class="panel-mode"></span>
            <button id="license-summary" class="panel-mode" type="button" aria-haspopup="dialog"></button>
          </div>
          <div class="panel-extras">
            <div id="update-banner" hidden><button id="update-banner-open" type="button" class="secondary">查看更新</button></div>
            <button id="quiz-retry" class="secondary" type="button" hidden>重试自动测验</button>
            <button id="quiz-new-api" class="secondary" type="button" hidden>重新请求 API 答案</button>
          </div>
          <details class="panel-support">
            <summary>更多</summary>
            <div class="actions">
              <button id="manual-workbench" type="button" class="secondary">答案工作台</button>
              <button id="panel-feedback" type="button" class="secondary">遇到问题</button>
              <button id="panel-agreement" type="button" class="secondary">用户协议</button>
            </div>
          </details>
        </div>
      </section>`;
    document.documentElement.append(host);
    startAdaptiveDock(host);
    const extraActions = root.querySelector(".panel-support .actions");
    for (const id of ["panel-review", "panel-trial", "capture"])
      extraActions.append(root.querySelector("#" + id));
    root
      .querySelector(".panel-actions")
      .append(root.querySelector("#panel-feedback"));
    const button = root.querySelector("#playback");
    const captureButton = root.querySelector("#capture");
    const answerStyle = document.createElement("style");
    answerStyle.textContent = `
      .cx-auto-quiz-answers{border-collapse:collapse;width:min(100%,540px);margin:10px 0 18px;text-align:left}
      .cx-auto-quiz-answers caption{font-weight:650;text-align:left;margin-bottom:6px}
      .cx-auto-quiz-answers th,.cx-auto-quiz-answers td{padding:4px 7px;border-bottom:1px solid #dbe5eb;font-size:12px}
      .cx-auto-quiz-answers thead{background:#edf5f3}
      .cx-auto-quiz-answers td[data-mismatch]{color:#8c371c;font-weight:650}
    `;
    root.append(answerStyle);
    const panel = root.querySelector(".panel");
    const panelMain = root.querySelector("#panel-main");
    const panelToggle = root.querySelector("#panel-toggle");
    const panelStatus = root.querySelector("#panel-status");
    const panelTask = root.querySelector(".panel-task");
    const panelChapter = root.querySelector("#panel-chapter");
    const panelResource = root.querySelector("#panel-resource");
    const licenseSummary = root.querySelector("#license-summary");
    const mediaProgress = root.querySelector("#media-progress");
    const mediaPosition = root.querySelector("#media-position");
    const mediaTime = root.querySelector("#media-time");
    const mediaRate = root.querySelector("#playback-rate-state");
    const setText = (node, value) => {
      if (node && node.textContent !== value) node.textContent = value;
    };
    const collapseKey = "kehang-panel-collapsed";
    const settingsSectionKey = "kehang-settings-section";
    const setCollapsed = (collapsed) => {
      if (collapsed && panelMain.contains(root.activeElement))
        panelToggle.focus();
      panelMain.hidden = collapsed;
      panel.dataset.collapsed = String(collapsed);
      panelToggle.setAttribute("aria-expanded", String(!collapsed));
      setText(panelToggle, collapsed ? "展开" : "收起");
    };
    const formatMediaTime = (time) => {
      const seconds = Math.floor(time);
      const minutes = Math.floor(seconds / 60);
      return minutes + ":" + String(seconds % 60).padStart(2, "0");
    };
    let studyTab = "",
      studyResource = "",
      studyQuiz = false,
      studyQuizProgress = "";
    let displayedMediaId = null;
    const setTitle = (node, title) => {
      setText(node, title);
      if (node.title !== title) node.title = title;
    };
    refreshStudyContext = (localQuiz) => {
      const currentId = currentChapterId();
      const linkedRow = currentId
        ? document.getElementById("cur" + currentId)
        : null;
      const currentRow =
        (visible(linkedRow) ? linkedRow : null) ||
        [...document.querySelectorAll(chapterDirectory)]
          .flatMap((directory) => [
            ...directory.querySelectorAll(selectedChapterRow + ",.is-current"),
          ])
          .find((row) => visible(row) && chapterId(row) === currentId);
      const rowTitle = currentRow?.querySelector(
        "[data-chapter-title],.catalog_name,.chapter-name,.chapterName,.title",
      );
      const title = normalizeStudyTitle(
        currentRow?.getAttribute("data-chapter-title") ||
          rowTitle?.getAttribute("title") ||
          cleanText(rowTitle) ||
          currentRow?.getAttribute("title") ||
          cleanText(currentRow),
      );
      setTitle(panelChapter, title || chapterHeading() || "正在读取章节");
      studyTab = studyTabLabel(selectedStudyTab());
      studyQuiz = quizDetected(localQuiz) || Boolean(quizRun);
      const material = [...quizFrames.values()].find(
        (frame) =>
          frame.material &&
          Date.now() - frame.seen < 6000 &&
          frameVisible(frame.source) !== false &&
          frame.materialToken !== null &&
          materialFrameToken(frame.source) === frame.materialToken,
      );
      studyResource = material?.materialTitle || "";
      if (!studyTab && material) studyTab = "课件";
      if (!studyQuiz) studyQuizProgress = "";
      renderPlaybackRate();
    };
    renderPlaybackRate = () => {
      const now = Date.now();
      const selected = remoteVideos.get(active);
      const observed = [...remoteVideos.values()].filter(
        (media) => media.visible && now - media.seen < 8000,
      );
      const allowMediaDisplay =
        !quizRun && (!studyTab || VIDEO_TAB_LABEL.test(studyTab));
      let record =
        allowMediaDisplay &&
        (observed.includes(selected)
          ? selected
          : observed.find((media) => !media.paused && !media.ended) ||
            observed.find(
              (media) => media.id === displayedMediaId && !media.ended,
            ));
      const frames = new Map();
      const ordered = record
        ? observed
            .filter((media) => {
              if (media.kind !== record.kind) return false;
              if (!frames.has(media.source))
                frames.set(media.source, playerFrameOrder(media.source));
              return frames.get(media.source) !== null;
            })
            .sort((left, right) => compareMediaOrder(left, right, frames))
        : [];
      const positionInPage = ordered.indexOf(record);
      if (positionInPage === -1) record = null;
      if (record) {
        displayedMediaId = record.id;
        const mediaKind = record.kind === "audio" ? "音频" : "视频";
        const ordinal =
          ordered.length > 1
            ? mediaKind + " " + (positionInPage + 1) + "/" + ordered.length
            : mediaKind;
        setTitle(
          panelResource,
          [normalizeStudyTitle(record.mediaTitle), ordinal]
            .filter(Boolean)
            .join(" · "),
        );
      } else {
        const task = studyQuiz
          ? ["章节测验", studyQuizProgress]
          : [studyResource, studyTab];
        setTitle(
          panelResource,
          [...new Set(task.filter(Boolean))].join(" · ") || "正在识别内容",
        );
      }
      const known =
        record && Number.isFinite(record.duration) && record.duration > 0;
      if (mediaProgress.hidden !== !known) mediaProgress.hidden = !known;
      if (!known) return;
      const position = Math.floor(
        Math.max(0, Math.min(record.duration, record.currentTime || 0)),
      );
      const percentage = Math.floor((position / record.duration) * 100);
      if (mediaPosition.value !== percentage) mediaPosition.value = percentage;
      setText(
        mediaTime,
        formatMediaTime(position) + " / " + formatMediaTime(record.duration),
      );
      const actual = Number(record.actualPlaybackRate);
      setText(
        mediaRate,
        Number.isFinite(actual) && actual > 0
          ? Math.abs(actual - playbackRate) < 0.01
            ? actual + "×"
            : "实际 " + actual + "× / 目标 " + playbackRate + "×"
          : "目标 " + playbackRate + "×",
      );
    };
    setCollapsed(GM_getValue(collapseKey, false) === true);
    panelToggle.addEventListener("click", () => {
      const collapsed = !panelMain.hidden;
      GM_setValue(collapseKey, collapsed);
      setCollapsed(collapsed);
    });
    captureButton.addEventListener("click", startCapture);
    licenseSummary.addEventListener("click", () => openSettings("service"));
    root
      .querySelector("#panel-trial")
      .addEventListener("click", () => openSettings("service"));
    root
      .querySelector("#panel-review")
      .addEventListener("click", () => openStudyReview(root));
    root
      .querySelector("#panel-log")
      .addEventListener("click", () => runtimeLog(root));
    root
      .querySelector("#manual-workbench")
      .addEventListener("click", () => openManualQuizReview(captureSession));
    root
      .querySelector("#panel-feedback")
      .addEventListener("click", () => feedbackView(root));
    root
      .querySelector("#panel-agreement")
      .addEventListener("click", () => consentView(root));
    diagnosticRoot = root;
    status = (message, eventCode) => {
      const explicitCode = Object.hasOwn(logMessages, eventCode)
        ? eventCode
        : undefined;
      const code = explicitCode || statusLogCode(message);
      if (
        code &&
        (explicitCode || panelStatus.textContent !== message) &&
        diagnosticEvents.at(-1)?.code !== code
      )
        diagnostic(code);
      const level = code && logMessages[code][0];
      panelTask.dataset.state =
        level === "warn" || level === "error"
          ? "attention"
          : enabled || quizRun
            ? "running"
            : "idle";
      setText(panelStatus, message);
      setText(root.querySelector(".auto-progress"), message);
    };
    renderButton = () =>
      setText(
        button,
        quizRun
          ? "停止当前任务"
          : enabled
            ? "停止连播"
            : savedQuizCheckpoint()
              ? "继续当前任务"
              : "开启连播",
      );
    setPlaybackEnabled = (value, persist = true) => {
      if (
        value &&
        !requireAgreement(root, () => status("协议已确认，请点击开启连播"))
      )
        return;
      if (persist) {
        runIntent = Boolean(value);
        if (!value) leaseWaitVisible = false;
      }
      if (value && !executorOwned()) {
        enabled = false;
        acquireExecutor().then((owned) => {
          if (owned && (runIntent || !persist))
            setPlaybackEnabled(true, persist);
          else if (!owned) showLeaseUnavailable();
          else releaseExecutor();
        });
        return;
      }
      enabled = Boolean(value) && localFeaturesAllowed();
      if (persist) quizPlaybackSuspension = null;
      if (enabled) {
        manualPausedVideos = new WeakSet();
        clickedLaunchers = new WeakSet();
        for (const record of remoteVideos.values()) {
          record.playAttempts = 0;
          record.lastPlayAttemptAt = 0;
          record.manualPaused = false;
        }
      }
      if (navigationIntent?.attempt) savePendingNavigation(null);
      navigationIntent = null;
      moving = false;
      if (persist) GM_setValue("enabled-" + COURSE_ID, runIntent);
      clearTimeout(quizTimer);
      quizTimer = null;
      // Configure each frame before issuing playback commands to it.
      for (const video of remoteVideos.values()) {
        if (video.source === window) continue;
        post(video.source, video.origin, playbackConfig());
      }
      if (!enabled && active) {
        const current = remoteVideos.get(active);
        if (current) tell(current, "PAUSE");
      }
      active = null;
      sawEnd =
        enabled &&
        playbackScope === "first" &&
        Boolean(firstPlaybackVideo()?.ended);
      quizSkipped = false;
      copyQuizContext = "";
      readyToAdvanceSince = 0;
      pageAdvanceAttempted = false;
      renderQuizMode();
      status(enabled ? "正在寻找视频…" : "连播已停止");
      if (enabled) scan();
      else if (!quizRun) releaseExecutor();
      renderPlaybackRate();
    };
    const togglePlayback = () => {
      if (!requireAgreement(root, togglePlayback)) return;
      if (quizRun) {
        stopQuiz("自动测验已停止；未发出的操作已取消");
        setPlaybackEnabled(false);
        return;
      }
      quizFailureContext = "";
      const saved = savedQuizCheckpoint();
      if (
        !enabled &&
        saved &&
        (autoQuiz || saved.manual) &&
        !chapterQuizTaskCompleted()
      ) {
        runAutomaticQuiz(saved);
        return;
      }
      setPlaybackEnabled(!enabled);
    };
    button.addEventListener("click", togglePlayback);
    const settingsButton = root.querySelector("#api-settings");
    const panelMode = root.querySelector("#panel-mode");
    const retryButton = root.querySelector("#quiz-retry");
    renderQuizMode = () => {
      const savedCheckpoint = savedQuizCheckpoint();
      const savedStage = savedCheckpoint?.stage;
      const apiRetryLabel = completeApiCheckpoint(savedCheckpoint)
        ? "复用已保存答案核对（不请求 API）"
        : "继续未完成的 API 分组";
      const answerReviewLabel = "查看并补全待核对答案";
      const savedCorrection = savedStage === "retry";
      panelMode.textContent =
        (playbackScope === "first" ? "首个音视频" : "本页全部音视频") +
        " · " +
        { video: "仅连播", copy: "测验暂停", automatic: "自动答题" }[studyMode];
      retryButton.hidden = (!autoQuiz && !savedCheckpoint?.manual) || enabled;
      retryButton.disabled = Boolean(quizRun);
      retryButton.textContent = savedCorrection
        ? "继续按平台答案修正"
        : savedStage === "review"
          ? answerReviewLabel
          : savedStage === "api"
            ? apiRetryLabel
            : savedStage === "submitted"
              ? "继续核对提交结果（不重复交卷）"
              : "重试自动测验";
      const newApi = root.querySelector("#quiz-new-api");
      if (newApi) {
        newApi.hidden = !["review", "api"].includes(savedStage);
        newApi.disabled = Boolean(quizRun);
      }
      const stop = root.querySelector("#auto-stop");
      if (stop) {
        stop.disabled = !quizRun;
        stop.textContent = quizRun ? "停止自动测验" : "自动测验已暂停";
      }
      for (const id of [
        "#auto-retry",
        "#auto-settings",
        "#fill-review-continue",
        "#answer-review-continue",
        "#fill-review-new-api",
        "#auto-api-new-request",
      ]) {
        const control = root.querySelector(id);
        if (control) control.disabled = Boolean(quizRun);
        if (control && id === "#auto-retry")
          control.textContent = savedCorrection
            ? "继续按平台答案修正"
            : savedStage === "review"
              ? answerReviewLabel
              : savedStage === "api"
                ? apiRetryLabel
                : savedStage === "submitted"
                  ? "继续核对提交结果（不重复交卷）"
                  : "手动重试 API 答题";
      }
      renderButton();
    };
    let settingsView = null;
    renderUpdate = () => {
      root.querySelector("#update-banner").hidden = true;
      if (!settingsView) return;
      const get = (id) => settingsView.querySelector("#" + id);
      get("update-current").textContent =
        "当前运行 v" + scriptVersion + " · Greasy Fork 版";
      get("update-latest").textContent = "更新由油猴和 Greasy Fork 管理";
      get("update-status").textContent =
        "在油猴已安装脚本列表中，对本脚本选择检查更新；合适时机刷新课程页生效。";
      get("update-changelog").textContent = "";
      get("update-check").textContent = "查看更新说明";
      get("update-check").disabled = false;
      const install = get("update-install");
      install.removeAttribute("href");
      install.textContent = "请在油猴管理面板检查更新";
      install.setAttribute("aria-disabled", "true");
      install.style.opacity = "0.7";
    };
    root
      .querySelector("#update-banner-open")
      .addEventListener("click", () => openSettings("update"));
    function openSettings(
      initialSection = GM_getValue(settingsSectionKey, "play"),
    ) {
      if (settingsView) {
        settingsView.selectSection(initialSection);
        return;
      }
      const view = document.createElement("div");
      settingsView = view;
      view.className = "settings";
      view.setAttribute("role", "dialog");
      view.setAttribute("aria-labelledby", "settings-title");
      view.innerHTML = `
        <div class="panel-header"><h2 id="settings-title">课航超星助手设置</h2><span class="panel-version">v${scriptVersion}</span></div>
        <div class="settings-form">
          <div class="settings-group"><h3>版本更新</h3><p id="update-current" class="hint"></p><p id="update-latest" class="hint"></p><p id="update-status" class="hint" role="status"></p><p id="update-changelog" class="hint" style="white-space:pre-wrap"></p><button id="update-check" type="button" class="secondary">检查更新</button><a id="update-install" target="_blank" rel="noopener noreferrer" class="secondary" role="button" style="display:block;box-sizing:border-box;width:100%;text-align:center;padding:10px 12px;border:1px solid #cfe2dc;border-radius:8px;background:#edf7f4;color:#176b53;text-decoration:none;font-weight:600">在线升级</a><p class="hint">点击后由油猴确认覆盖安装；完成后刷新课程页生效，不会立即刷新或打断当前任务。安装后在合适时机刷新课程页；油猴自动检查与自动安装需在扩展设置中开启。请从固定安装地址覆盖安装，保留次数码和设置，不要先卸载。</p></div>
          <div class="settings-group"><h3>答题次数</h3><div class="trial-card"><h3>免费 AI</h3><p id="trial-state" class="hint" role="status">免费次数待同步</p><button id="trial-use" type="button" class="secondary" hidden>切换到免费 AI</button><button id="trial-paid" type="button" class="secondary" hidden>切换到已绑定次数码</button><details><summary>自动使用与隐私</summary><label style="display:flex;align-items:center;gap:8px"><input id="trial-consent" type="checkbox" style="width:16px;min-height:16px;margin:0">允许自动使用免费 AI</label><p class="hint">开启后，题库未命中时可自动发送练习题干与选项给 AI。也可以在题库中单次选择使用 AI。</p></details></div><a id="settings-buy-quota" class="purchase-link" target="_blank" rel="noopener noreferrer" href="${purchaseHome}">购买答题次数</a><p id="license-details" class="hint"></p><p id="license-tail" class="hint"></p>
            <label>次数码<input id="license-key" type="password" autocomplete="off" spellcheck="false" placeholder="粘贴 CX- 开头的次数码"></label><button id="license-show" type="button" class="secondary">临时显示次数码</button>
            <p id="license-state" class="hint" role="status"></p><button id="license-verify" type="button">查询并保存次数码</button><button id="license-clear" type="button" class="secondary">移除本机次数码</button>
            <div id="license-clear-confirm" hidden><p class="hint">从当前浏览器移除次数码？该码余额仍可使用。</p><button id="license-clear-yes" type="button">确认移除</button><button id="license-clear-no" type="button" class="secondary">取消</button></div></div>
          <div class="settings-group">
            <h3>播放设置</h3><label><input id="kh-prefer-fanya" type="checkbox">优先体验新版（泛雅模式）</label><label>设置来源<select id="preferences-scope"><option value="global">全局默认</option><option value="course">仅当前课程覆盖</option></select></label><p class="hint">切回全局时，已保存的课程覆盖会保留。</p>
            <div class="label-grid">
            <label>声音<select id="playback-muted"><option value="yes">静音播放（默认）</option><option value="no">有声播放</option></select></label>
            <label>播放倍数
              <select id="playback-rate">
                <option value="1">1 倍</option>
                <option value="1.25">1.25 倍</option>
                <option value="1.5">1.5 倍</option>
                <option value="1.75">1.75 倍</option>
                <option value="2" selected>2 倍（默认）</option>
              </select>
            </label>
            </div>
            <p class="hint">同意协议后，首次打开课程默认开启连播。点击「停止连播」会记住当前课程的选择。有声播放被浏览器拦截时，请手动启动播放器。</p>
            <details id="quiz-timing"><summary>答题操作间隔（章节练习与视频弹题）</summary>
            <label>答题：每次选项操作间隔（秒）<input id="quiz-option-seconds" type="number" min="1" max="60" step="1"></label>
            <label>答题：每题开始前等待（秒）<input id="quiz-question-seconds" type="number" min="1" max="60" step="1"></label>
            <label>答题：提交前等待（秒）<input id="quiz-submit-seconds" type="number" min="3" max="60" step="1"></label>
            <p class="hint">章节练习和允许辅助的视频弹题共用间隔：默认每次操作2秒、每题开始前5秒、提交前10秒，下一次填写生效。提交后的反馈等待独立计时。降低连续操作频率不保证免于平台验证；遇到验证码暂停并由你手动验证。</p>
            </details>
            <label>每页播放范围
              <select id="playback-scope">
                <option value="all">播放本页全部音视频</option>
                <option value="first">只播第一个音视频</option>
              </select>
            </label>
            <p id="scope-hint" class="hint">有未完成的任务点时，先完成当前页的任务点。</p>
            <h3>任务策略（当前课程）</h3><label>章节测验
              <select id="study-mode">
                <option value="video">跳过测验，继续看视频</option>
                <option value="copy">停在测验页，手动截图复制</option>
                <option value="automatic">自动回答允许辅助的练习（默认）</option>
              </select>
            </label>
            <label>视频弹题<select id="video-quiz-mode"><option value="video">使用平台跳过按钮（如有）</option><option value="copy">暂停并手动处理</option><option value="automatic">自动回答允许辅助的弹题</option></select></label>
            <p class="hint">已完成任务直接下一页；不会自动重做已完成测验。章节测验与视频弹题分别设置。</p>
            <p id="study-hint" class="hint"></p>
            <label id="quiz-auto-submit-field">允许自动提交
              <select id="quiz-auto-submit" aria-describedby="quiz-submit-policy-hint">
                <option value="off">关闭，填写后由我检查</option>
                <option value="on">开启，整卷核对通过后提交（默认）</option>
              </select>
            </label>
            <label id="quiz-minimum-rate-field">答案确认率门槛（百分比）
              <input id="quiz-minimum-rate" type="number" min="1" max="100" step="1" aria-describedby="quiz-submit-policy-hint">
            </label>
            <p id="quiz-submit-policy-hint" class="hint">允许辅助的练习达到确认率门槛且整卷作答有效后提交。确认率指答案能够匹配题目和选项的比例，实际得分以平台批改为准。</p>
            <label id="quiz-wrong-action-field">答错后处理
              <select id="quiz-wrong-action">
                <option value="correct">按平台标准答案重做</option>
                <option value="next">直接下一节，不重做</option>
              </select>
            </label>
            <p id="quiz-wrong-action-hint" class="hint">平台确认有错题后按此设置处理，下一节锁定时会暂停。</p>
          </div>
          <div id="api-fields" class="settings-group"><h3>AI 服务状态</h3><p>AI 由管理员统一配置，无需填写 API 密钥。</p><p id="kh-service-state" role="status"></p><button id="kh-service-refresh" type="button" class="secondary">刷新服务与次数</button><p class="hint">有效答案生成成功每题扣1次。多选整题1次；失败和不确定答案不扣。同一题同一批次重试免费，取消已完成的生成仍会结算。AI可能答错，请核对后提交。</p></div>
          <div id="settings-review" class="settings-group"><h3>复习题库</h3><p class="hint">管理题库来源，在复习或允许辅助的练习中进行多源查询。</p><button id="settings-review-open" type="button" class="secondary">复习题库管理</button></div>
          <div class="settings-group"><h3>帮助与诊断</h3><a id="settings-help-link" target="_blank" rel="noopener noreferrer">查看安装与使用帮助</a><p class="hint">导出只含版本、状态码、任务阶段和调用计数，不含 KEY、API 密钥、题目、答案或完整地址。</p><button id="diagnostic-export" type="button" class="secondary">导出脱敏诊断</button></div>
          <div class="actions">
            <button id="api-save" type="button">保存设置</button>
            <button id="api-close" class="secondary" type="button">关闭</button>
          </div>
          <p id="api-feedback" role="status"></p>
        </div>`;
      const get = (id) => view.querySelector("#" + id);
      const groups = [
        ...view.querySelectorAll(".settings-form > .settings-group"),
      ];
      const sections = {};
      const nav = document.createElement("nav");
      nav.className = "settings-nav";
      nav.setAttribute("aria-label", "设置分区");
      view.querySelector(".panel-header").after(nav);
      for (const [id, title] of [
        ["play", "常用设置"],
        ["service", "AI 与次数"],
        ["update", "更新帮助"],
      ]) {
        const section = document.createElement("section");
        section.dataset.section = id;
        sections[id] = section;
        view.querySelector(".settings-form").prepend(section);
        const tab = document.createElement("button");
        tab.type = "button";
        tab.textContent = title;
        tab.dataset.section = id;
        tab.className = "secondary";
        tab.addEventListener("click", () => selectSection(id));
        nav.append(tab);
      }
      sections.update.append(groups[0], groups[5]);
      sections.service.append(groups[1], groups[3], get("settings-review"));
      sections.play.append(groups[2]);
      const basic = sections.play;
      const advanced = document.createElement("details");
      advanced.id = "kh-advanced-settings";
      const heading = document.createElement("summary");
      heading.textContent = "高级设置（一般无需修改）";
      advanced.append(heading);
      const group = groups[2],
        primary = group.querySelector(".label-grid");
      const title = group.querySelector("h3");
      title.textContent = "播放与自动答题";
      const basicNote = document.createElement("p");
      basicNote.className = "kh-basic-note";
      basicNote.textContent =
        "默认2倍速、静音；允许辅助的练习自动答题。需要调整任务处理方式时再打开高级设置。";
      for (const child of [...group.children])
        if (child !== title && child !== primary) advanced.append(child);
      group.append(basicNote, advanced);
      const serviceAdvanced = document.createElement("details");
      serviceAdvanced.id = "kh-service-advanced";
      const serviceTitle = document.createElement("summary");
      serviceTitle.textContent = "服务与题库详情";
      serviceAdvanced.append(serviceTitle, groups[3], get("settings-review"));
      sections.service.append(serviceAdvanced);
      get("diagnostic-export").textContent = "遇到问题，联系我们";
      get("license-show").textContent = "显示次数码";
      get("license-clear").textContent = "移除次数码";
      const note = document.createElement("p");
      note.id = "settings-scope-note";
      note.className = "hint";
      nav.after(note);
      const discard = document.createElement("div");
      discard.id = "settings-discard";
      discard.hidden = true;
      discard.innerHTML =
        '<p>存在未保存修改。返回相应分区保存，或放弃修改关闭。</p><button id="settings-discard-yes" type="button">放弃修改并关闭</button><button id="settings-discard-no" type="button">继续编辑</button>';
      view.querySelector(".actions").before(discard);
      let selectedSection = "play";
      const baselines = {};
      const snapshot = (section) =>
        JSON.stringify(
          [...sections[section].querySelectorAll("input,select")].map((e) => [
            e.id,
            e.value,
            e.type === "checkbox" ? e.checked : null,
          ]),
        );
      const selectSection = (id) => {
        if (id === "license" || id === "api") id = "service";
        selectedSection = Object.hasOwn(sections, id) ? id : "play";
        GM_setValue(settingsSectionKey, selectedSection);
        for (const [name, section] of Object.entries(sections))
          section.hidden = name !== selectedSection;
        for (const tab of nav.querySelectorAll("button"))
          tab.setAttribute(
            "aria-pressed",
            String(tab.dataset.section === selectedSection),
          );
        get("api-save").hidden = selectedSection !== "play";
        get("api-save").textContent = "保存设置";
        get("settings-scope-note").textContent =
          selectedSection === "play"
            ? "通常保持默认即可，修改后点击保存。"
            : selectedSection === "service"
              ? "AI 接口由后台配置，你无需填写密钥。"
              : "";
        feedbackIfReady();
      };
      const feedbackIfReady = () => {
        get("api-feedback").textContent = "";
      };
      view.selectSection = selectSection;
      get("settings-help-link").href = helpHome;
      get("update-check").addEventListener("click", () => checkForUpdates());
      get("update-install").addEventListener("keydown", (event) => {
        if (event.key === " " && get("update-install").hasAttribute("href")) {
          event.preventDefault();
          get("update-install").click();
        }
      });
      renderUpdate();
      get("diagnostic-export").addEventListener("click", () =>
        feedbackView(root),
      );

      const showTrial = (message = "") => {
        setText(get("trial-state"), message || freeAiStatusText(trialStatus));
        get("trial-consent").checked = freeAiConsent();
        get("trial-use").hidden = !savedLicense?.key || trialSelected();
        get("trial-paid").hidden = !savedLicense?.key || !trialSelected();
      };
      view.showTrial = showTrial;
      const refreshTrialView = async () => {
        showTrial();
        if (agreed()) await refreshFreeAiStatus().catch(() => {});
      };
      get("trial-consent").onchange = async (event) => {
        const checkbox = event.currentTarget;
        const allowed = checkbox.checked;
        if (quizRun || !requireAgreement(root)) {
          showTrial(
            quizRun ? "请先停止当前答题任务再修改。" : "请先阅读用户协议。",
          );
          return;
        }
        try {
          await GM_setValue("kehang-trial-consent-v1", allowed);
          if (!allowed && trialSelected()) {
            assistantInfo = null;
            balanceMessage = "";
          }
          renderLicense();
        } catch {
          showTrial("设置未保存，请检查脚本管理器权限后重试。");
        }
      };
      const useBalance = async (free) => {
        if (quizRun) {
          showTrial("请先停止当前答题任务再切换。");
          return;
        }
        balanceGeneration++;
        await GM_setValue("kehang-trial-selected-v1", free);
        assistantInfo = null;
        balanceMessage = "";
        renderLicense();
        await refreshAssistant();
        showTrial();
      };
      get("trial-use").onclick = () =>
        useBalance(true).catch((error) => showTrial(error.message));
      get("trial-paid").onclick = () =>
        useBalance(false).catch((error) => showTrial(error.message));
      void refreshTrialView();
      get("license-key").value = "";
      const showService = () => {
        const info = assistantInfo;
        const quota = info?.quota;
        const state = info
          ? (info.enabled ? "服务已启用" : "服务未启用") +
            " · AI 服务商：" +
            (info.providerLabel || "后台统一配置") +
            " · " +
            (info.trial
              ? "免费体验剩余 " + quota.remaining + " 次（不会自动扣付费余额）"
              : quota?.mode === "quota"
                ? "剩余 " + quota.remaining + " 次"
                : "旧卡原有效期权益")
          : "可刷新免费次数或查询已绑定的次数码。";
        setText(get("kh-service-state"), state);
      };
      const showLicenseDetails = () => {
        setText(
          get("license-tail"),
          savedLicense?.key
            ? "已保存次数码 · 尾号 " + savedLicense.key.slice(-6)
            : "尚未保存次数码",
        );
        setText(
          get("license-details"),
          !assistantInfo?.trial && assistantInfo?.quota?.mode === "quota"
            ? "已使用 " +
                assistantInfo.quota.used +
                " 次 · 处理中 " +
                assistantInfo.quota.reserved +
                " 次"
            : "",
        );
        showService();
      };
      view.showLicenseDetails = showLicenseDetails;
      showLicenseDetails();
      get("kh-service-refresh").addEventListener("click", async () => {
        const button = get("kh-service-refresh");
        button.disabled = true;
        try {
          await refreshAssistant(true);
          showLicenseDetails();
        } catch (error) {
          setText(get("kh-service-state"), error.message);
        } finally {
          button.disabled = false;
        }
      });
      let keyRevealTimer = null;
      get("license-show").addEventListener("click", () => {
        clearTimeout(keyRevealTimer);
        const input = get("license-key");
        if (input.type === "text") {
          input.type = "password";
          get("license-show").textContent = "临时显示次数码";
          return;
        }
        if (!input.value) input.value = savedLicense?.key || "";
        input.type = "text";
        get("license-show").textContent = "隐藏次数码";
        keyRevealTimer = setTimeout(() => {
          input.type = "password";
          get("license-show").textContent = "临时显示次数码";
        }, 15000);
      });
      get("license-state").textContent = balanceStatus();
      get("license-verify").addEventListener(
        "click",
        async function checkBalanceCode() {
          if (!requireAgreement(root, checkBalanceCode)) return;
          const button = get("license-verify");
          button.disabled = true;
          try {
            const key = (
              get("license-key").value.trim() ||
              savedLicense?.key ||
              ""
            ).toUpperCase();
            if (!/^CX-[A-F0-9]{32}$/.test(key)) {
              get("license-state").textContent = "请填写完整的 CX- 次数码";
              return;
            }
            get("license-state").textContent = "正在查询余额…";
            const result = await saveBalance({
              origin: licenseHome || defaultLicenseServer,
              key,
            });
            if (view.isConnected) {
              get("license-state").textContent = result.message;
              showLicenseDetails();
              if (result.ok) {
                get("license-key").value = "";
                get("license-key").type = "password";
              }
            }
          } finally {
            button.disabled = false;
          }
        },
      );
      get("license-clear").addEventListener("click", () => {
        get("license-clear-confirm").hidden = false;
      });
      get("license-clear-no").addEventListener("click", () => {
        get("license-clear-confirm").hidden = true;
      });
      get("license-clear-yes").addEventListener("click", () => {
        balanceGeneration++;
        get("license-clear-confirm").hidden = true;
        savedLicense = null;
        assistantInfo = null;
        balanceMessage = "";
        GM_setValue(licenseStorageKey, null);
        GM_setValue("kehang-service-info", null);
        if (quizRun && !savedQuizCheckpoint()?.manual)
          stopQuiz("次数码已移除，自动测验已暂停", true);
        get("license-key").value = "";
        renderAssistant();
        renderLicense();
      });

      const scope = get("playback-scope");
      const rate = get("playback-rate");
      rate.value = String(playbackRate);
      get("playback-muted").value = mutePlayback ? "yes" : "no";
      get("video-quiz-mode").value = videoQuizMode;
      const pacing = quizTiming();
      get("quiz-option-seconds").value = pacing.option / 1000;
      get("quiz-question-seconds").value = pacing.question / 1000;
      get("quiz-submit-seconds").value = pacing.submit / 1000;
      const preferencesScope = get("preferences-scope");
      preferencesScope.value = GM_getValue(
        "course-overrides-enabled-" + COURSE_ID,
        false,
      )
        ? "course"
        : "global";
      let previousPreferenceScope = preferencesScope.value;
      preferencesScope.addEventListener("change", () => {
        const next = preferencesScope.value;
        preferencesScope.value = previousPreferenceScope;
        if (baselines.play && snapshot("play") !== baselines.play) {
          feedback.textContent =
            "请先保存播放设置或关闭并放弃修改，再切换设置来源";
          return;
        }
        preferencesScope.value = next;
        previousPreferenceScope = next;
        const overrides =
          preferencesScope.value === "course"
            ? GM_getValue("course-overrides-v1-" + COURSE_ID, {})
            : {};
        const value = (key, fallback) =>
          overrides[key] ?? GM_getValue(key, fallback);
        rate.value = String(normalizePlaybackRate(value(playbackRateKey, 2)));
        get("playback-muted").value =
          value(mutePlaybackKey, true) !== false ? "yes" : "no";
        for (const [key, fallback] of [
          ["quiz-option-seconds", 2],
          ["quiz-question-seconds", 5],
          ["quiz-submit-seconds", 10],
        ])
          get(key === "quiz-api-batch-size" ? "api-batch-size" : key).value =
            value(key, fallback);
      });
      get("kh-prefer-fanya").checked = GM_getValue("kehang-prefer-fanya", true);
      const mode = get("study-mode");
      const wrongAction = get("quiz-wrong-action");
      const autoSubmit = get("quiz-auto-submit");
      const minimumRate = get("quiz-minimum-rate");
      wrongAction.value = wrongAnswerAction;
      autoSubmit.value = quizAutoSubmit ? "on" : "off";
      minimumRate.value = String(quizMinimumRate);
      scope.value = playbackScope;
      mode.value = studyMode;
      const feedback = get("api-feedback");
      const cancelModels = () => {};
      const renderStudy = () => {
        const automatic = mode.value === "automatic";
        get("scope-hint").hidden = scope.value !== "first";
        for (const id of [
          "quiz-auto-submit-field",
          "quiz-minimum-rate-field",
          "quiz-submit-policy-hint",
          "quiz-wrong-action-field",
          "quiz-wrong-action-hint",
        ])
          get(id).hidden = !automatic;
        get("study-hint").textContent = automatic
          ? "先查题库，再由已启用的 AI 服务补题。正式测验或平台未明确允许辅助时，请在页面作答。"
          : "";
      };
      scope.addEventListener("change", renderStudy);
      mode.addEventListener("change", renderStudy);
      const returnFocus = root.activeElement;
      const closeSettings = (force = false) => {
        if (
          !force &&
          (baselines.play !== snapshot("play") ||
            (get("license-key").value.trim() &&
              get("license-key").value.trim().toUpperCase() !==
                savedLicense?.key))
        ) {
          get("settings-discard").hidden = false;
          return false;
        }
        clearTimeout(keyRevealTimer);
        get("license-key").value = "";
        cancelModels();
        view.remove();
        settingsView = null;
        if (returnFocus?.isConnected) returnFocus.focus();
        else settingsButton.focus();
        return true;
      };
      get("settings-review-open").addEventListener("click", () => {
        if (closeSettings()) openStudyReview(root);
      });
      get("api-close").addEventListener("click", () => closeSettings());
      get("settings-discard-yes").addEventListener("click", () =>
        closeSettings(true),
      );
      get("settings-discard-no").addEventListener("click", () => {
        get("settings-discard").hidden = true;
      });
      view.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeSettings();
      });
      const saveStudy = (nextMode) => {
        const changed = studyMode !== nextMode;
        studyMode = nextMode;
        autoQuiz = nextMode === "automatic";
        videoQuizMode = get("video-quiz-mode").value;
        GM_setValue(videoQuizModeKey, videoQuizMode);
        changeVideoQuizConfig(videoQuizMode, videoQuizGeneration + 1);
        broadcastPlayback();
        GM_setValue(studyModeKey, studyMode);
        GM_setValue("api-quiz-" + COURSE_ID, autoQuiz);
        if (changed) {
          quizFailureContext = "";
          copyQuizContext = "";
          clearTimeout(quizTimer);
          quizTimer = null;
        }
      };
      const saveQuizSubmissionSettings = (allow, threshold) => {
        quizAutoSubmit = allow;
        quizMinimumRate = threshold;
        GM_setValue(quizAutoSubmitKey, allow);
        GM_setValue(quizMinimumRateKey, threshold);
      };
      const pauseQuizForSettings = (message) => {
        if (!quizRun) return;
        const context = quizRun.context;
        const saved = context === quizContext() && savedQuizCheckpoint();
        if (saved)
          GM_setValue(currentCheckpointKey(), { ...saved, paused: true });
        quizFailureContext = context;
        stopQuiz(message, true);
      };
      get("api-save").addEventListener("click", () => {
        if (selectedSection !== "play") return;
        const automatic = mode.value === "automatic";
        const nextAutoSubmit = automatic
          ? autoSubmit.value === "on"
          : quizAutoSubmit;
        const nextMinimumRate = automatic
          ? minimumRate.valueAsNumber
          : quizMinimumRate;
        if (!isQuizMinimumRate(nextMinimumRate)) {
          feedback.textContent = "章节测试正确率请填写 1 到 100 之间的整数。";
          minimumRate.focus();
          return;
        }
        if (
          mode.value !== studyMode ||
          wrongAction.value !== wrongAnswerAction ||
          nextAutoSubmit !== quizAutoSubmit ||
          nextMinimumRate !== quizMinimumRate
        )
          pauseQuizForSettings("任务策略已修改，自动测验已暂停");
        saveQuizSubmissionSettings(nextAutoSubmit, nextMinimumRate);
        GM_setValue("kehang-prefer-fanya", get("kh-prefer-fanya").checked);
        GM_setValue(
          "course-overrides-enabled-" + COURSE_ID,
          preferencesScope.value === "course",
        );
        wrongAnswerAction = wrongAction.value === "next" ? "next" : "correct";
        GM_setValue(wrongAnswerActionKey, wrongAnswerAction);
        for (const [id, min, fallback] of [
          ["quiz-option-seconds", 1, 2],
          ["quiz-question-seconds", 1, 5],
          ["quiz-submit-seconds", 3, 10],
        ]) {
          const raw = Number(get(id).value);
          saveScopedSetting(
            id,
            Math.max(min, Math.min(60, Number.isFinite(raw) ? raw : fallback)),
          );
        }
        setPlaybackRate(rate.value);
        setMutePlayback(get("playback-muted").value === "yes");
        saveStudy(mode.value);
        setPlaybackScope(scope.value);
        baselines.play = snapshot("play");
        feedback.textContent = "播放与任务设置已保存；答题服务由管理员统一配置";
        renderQuizMode();
        if (enabled) choose();
      });
      renderStudy();
      baselines.play = snapshot("play");
      const defaults = document.createElement("div");
      defaults.innerHTML = `<button type="button" id="kh-reset" class="secondary">恢复默认设置</button>
        <div id="kh-reset-confirm" hidden>
          <p>恢复 2 倍速、静音、本页全部音视频和默认填写间隔。允许辅助的练习使用自动答题和提交，确认率门槛为 100%。正在答题时会暂停当前这次操作。</p>
          <button id="kh-reset-yes" type="button">确认恢复</button>
          <button id="kh-reset-no" type="button" class="secondary">取消</button>
        </div>`;
      sections.play.append(defaults);
      get("kh-reset").onclick = () => {
        get("kh-reset-confirm").hidden = false;
      };
      get("kh-reset-no").onclick = () => {
        get("kh-reset-confirm").hidden = true;
      };
      get("kh-reset-yes").onclick = () => {
        if (quizRun) {
          pauseQuizForSettings("恢复默认设置，自动测验已暂停");
          setPlaybackEnabled(false);
        }
        saveQuizSubmissionSettings(
          defaultQuizAutoSubmit,
          defaultQuizMinimumRate,
        );
        wrongAnswerAction = "correct";
        GM_setValue(wrongAnswerActionKey, wrongAnswerAction);
        GM_setValue(
          "course-overrides-enabled-" + COURSE_ID,
          preferencesScope.value === "course",
        );
        for (const [key, value] of [
          ["playback-rate", 2],
          ["playback-muted", true],
          ["quiz-option-seconds", 2],
          ["quiz-question-seconds", 5],
          ["quiz-submit-seconds", 10],
        ])
          saveScopedSetting(key, value);
        setPlaybackRate(2);
        setMutePlayback(true);
        setPlaybackScope("all");
        mode.value = defaultStudyMode;
        get("video-quiz-mode").value = defaultStudyMode;
        saveStudy(defaultStudyMode);
        GM_setValue("kehang-prefer-fanya", true);
        closeSettings(true);
        status("已恢复默认播放和任务设置", "defaults_restored");
      };
      root.append(view);
      selectSection(initialSection);
      nav.querySelector('button[aria-pressed="true"]').focus();
    }
    settingsButton.addEventListener("click", () => openSettings());
    root.querySelector("#quiz-new-api")?.addEventListener("click", () => {
      if (quizRun || !autoQuiz) return;
      GM_setValue(currentCheckpointKey(), null);
      quizFailureContext = "";
      runAutomaticQuiz();
    });
    retryButton.addEventListener("click", () => {
      if (!autoQuiz && !savedQuizCheckpoint()?.manual) return;
      quizFailureContext = "";
      runAutomaticQuiz();
    });

    let captureView = null;
    const returnPreview = document.createElement("button");
    returnPreview.type = "button";
    returnPreview.textContent = "返回答题预览";
    returnPreview.style.marginTop = "8px";
    returnPreview.hidden = true;
    returnPreview.addEventListener("click", () => {
      if (!captureView) return;
      captureView.hidden = false;
      returnPreview.hidden = true;
      captureView.querySelector("#auto-view-page")?.focus();
    });
    root.querySelector("section").append(returnPreview);
    closeAutomaticCapture = () => {
      if (!captureView || !captureSession?.automatic) return;
      captureView.remove();
      captureView = null;
      captureSession = null;
      returnPreview.hidden = true;
    };
    renderQuizAnswers = (session) => {
      if (captureSession !== session) return;
      if (session.automatic && session.questions?.length) {
        const { count, total } = pageAnswerCoverage(
          session.questions,
          (session.selections || []).filter(Boolean),
        );
        studyQuiz = true;
        studyQuizProgress = "已填写 " + count + "/" + total + " 题";
        renderPlaybackRate();
      }
      const table = captureView?.querySelector(".cx-auto-quiz-answers");
      const pageRate = captureView?.querySelector("#kh-page-answer-rate");
      if (pageRate) pageRate.textContent = session.pageAnswerRate || "";
      if (!table) return;
      table.querySelector("#quiz-answer-source").textContent =
        session.platformAnswers
          ? "平台答案（按正文绑定）"
          : session.manual
            ? "手动核对"
            : "模型建议";
      table.querySelector("#quiz-answer-selected").textContent = session.graded
        ? "平台记录"
        : session.questions.some((question) => question.kind === "fill")
          ? "页面作答"
          : "页面勾选";
      const suggested = new Map(
        (session.answers || []).map((answer) => [answer?.id, answer]),
      );
      const checked = new Map();
      for (const answer of session.selections || [])
        if (answer) checked.set(answer.id, answer.choices);
      const numbers = new Map();
      const rows = session.questions.map((question) => {
        const answer = suggested.get(question.id);
        const expected = Array.isArray(answer?.choices)
          ? answer.choices
              .map(question.kind === "fill" ? normalizeBlank : normalizeChoice)
              .filter(Boolean)
          : [];
        const observed = checked.get(question.id);
        const row = document.createElement("tr");
        const number = (numbers.get(question.kind) || 0) + 1;
        numbers.set(question.kind, number);
        const kind =
          { single: "单选", multiple: "多选", judge: "判断", fill: "填空" }[
            question.kind
          ] || "题目";
        row.insertCell().textContent =
          "第 " + question.id.slice(1) + " 题 · " + kind + " " + number;
        const recommendation =
          answer?.formatProblem ||
          expected.join("、") ||
          (answer ? "未返回可用答案" : "待请求");
        row.insertCell().textContent =
          !session.answers || (session.apiPending && !answer)
            ? "待请求"
            : answer?.formatProblem || answer?.certain === true
              ? recommendation
              : recommendation + "（模型未确认）";
        const actual = row.insertCell();
        actual.textContent = observed
          ? (question.kind === "fill"
              ? observed.map((value) => normalizeBlank(value) || "未填写")
              : observed.map((key) => key || "?")
            ).join("、") || "未勾选"
          : "未获取";
        const comparable = (values) =>
          question.kind === "fill"
            ? JSON.stringify(values.map(normalizeBlank))
            : [...values].sort().join(",");
        if (
          expected.length &&
          observed &&
          comparable(expected) !== comparable(observed)
        )
          actual.dataset.mismatch = "";
        return row;
      });
      table.tBodies[0].replaceChildren(...rows);
    };
    showCapture = (session) => {
      if (session.automatic) captureSession = session;
      if (captureView) captureView.remove();
      returnPreview.hidden = true;
      captureView = document.createElement("div");
      captureView.className = "capture";
      captureView.setAttribute("role", "dialog");
      captureView.setAttribute("aria-label", "题目截图");
      const header = document.createElement("header");
      const heading = document.createElement("strong");
      const pending = session.discovering || session.pending.size > 0;
      heading.textContent = session.discovering
        ? "正在重新识别页面题目，请稍候…"
        : pending
          ? "正在截取全部题目，请稍候…"
          : session.pages.length
            ? "已截取 " +
              session.count +
              " 题，共 " +
              session.pages.length +
              " 张图片"
            : session.automatic
              ? "答题预览"
              : "暂无可复制的截图";
      header.append(heading);
      const feedback = document.createElement("p");
      feedback.setAttribute("role", "status");
      feedback.setAttribute("aria-live", "polite");
      let copyingImage = false;
      const imageControls = [];
      const copyCurrent = (index, control) => {
        if (copyingImage) return;
        copyingImage = true;
        control.setAttribute("aria-busy", "true");
        feedback.textContent = "正在复制第 " + (index + 1) + " 张…";
        let copying;
        try {
          copying = copyScreenshot(session.pages[index]);
        } catch (error) {
          copying = Promise.reject(error);
        }
        copying
          .then(
            () => {
              imageControls.forEach((item, itemIndex) => {
                item.image.classList.toggle("copied", itemIndex === index);
                item.caption.textContent =
                  "第 " +
                  (itemIndex + 1) +
                  " 张 · " +
                  (itemIndex === index
                    ? "已复制，点击可再次复制"
                    : "点击图片复制");
              });
              feedback.textContent =
                "已复制第 " + (index + 1) + " 张。可按 Ctrl + V 粘贴图片。";
            },
            () => {
              feedback.textContent =
                "复制未成功。请允许浏览器写入剪贴板，或右键当前图片选择“复制图片”。";
            },
          )
          .finally(() => {
            copyingImage = false;
            control.removeAttribute("aria-busy");
          });
      };
      const close = document.createElement("button");
      close.textContent = "关闭";
      close.addEventListener("click", () => {
        clearTimeout(session.timeout);
        session.refreshTimers.forEach(clearTimeout);
        if (captureSession === session) captureSession = null;
        captureView.remove();
        captureView = null;
        returnPreview.hidden = true;
        captureButton.disabled = false;
        button.disabled = false;
        if (!session.automatic)
          status("截图预览已关闭；需要继续播放时点击“开启连播”");
      });
      const refresh = document.createElement("button");
      refresh.textContent = "重新识别并截图";
      refresh.disabled = pending;
      refresh.addEventListener("click", startCapture);
      if (session.automatic) {
        const viewPage = document.createElement("button");
        viewPage.id = "auto-view-page";
        viewPage.textContent = "查看答题页";
        viewPage.addEventListener("click", () => {
          captureView.hidden = true;
          returnPreview.hidden = false;
          returnPreview.focus();
        });
        header.append(viewPage);
      }
      header.append(refresh, close);
      if (!session.automatic) {
        const manual = document.createElement("button");
        manual.textContent = "手动修改当前题目";
        manual.type = "button";
        manual.addEventListener("click", () => openManualQuizReview(session));
        header.append(manual);
      }
      if (session.automatic) {
        const stop = document.createElement("button");
        stop.id = "auto-stop";
        stop.textContent = "停止自动测验";
        stop.addEventListener("click", () => {
          stopQuiz("自动测验已停止；已保留截图，未发出的操作已取消");
          stop.disabled = true;
          stop.textContent = "已停止";
        });
        header.append(stop);
        const retry = document.createElement("button");
        retry.id = "auto-retry";
        retry.textContent = "手动重试 API 答题";
        retry.addEventListener("click", () => {
          quizFailureContext = "";
          runAutomaticQuiz();
        });
        const settings = document.createElement("button");
        settings.id = "auto-settings";
        settings.textContent = "设置";
        settings.addEventListener("click", () => openSettings());
        const manual = document.createElement("button");
        manual.id = "quiz-manual-edit";
        manual.type = "button";
        manual.textContent = "手动修改当前题目";
        manual.addEventListener("click", () => openManualQuizReview(session));
        header.append(retry, settings, manual);
        if (savedQuizCheckpoint()?.stage === "api") {
          const restart = document.createElement("button");
          restart.type = "button";
          restart.id = "auto-api-new-request";
          restart.textContent = "重新请求整卷 API";
          restart.addEventListener("click", () =>
            root.querySelector("#quiz-new-api")?.click(),
          );
          header.append(restart);
        }
      }
      captureView.append(header);
      if (session.submissionReview) {
        const review = session.submissionReview;
        const box = document.createElement("div");
        const guide = document.createElement("p");
        guide.textContent = review.canResubmit
          ? "刷新后题目编码变化，旧提交记录不能直接套用。请对照页面核对当前全部题目和勾选，确认平台仍显示“待完成”。确认后仅复用这些答案，不请求 API。"
          : "当前无法确认试卷尚未提交，或存在未填写项。已保留答案，不再次交卷；请先查看平台状态并补全题目。";
        const check = document.createElement("input");
        check.type = "checkbox";
        check.id = "submission-review-check";
        const label = document.createElement("label");
        label.append(check, " 我已核对全部题目和勾选，确认当前试卷待完成");
        const button = document.createElement("button");
        button.id = "submission-review-submit";
        button.textContent = "复用已核对勾选并提交（不请求 API）";
        button.disabled = true;
        check.addEventListener("change", () => {
          button.disabled = !check.checked || !review.canResubmit;
        });
        button.addEventListener("click", () => {
          const saved = savedQuizCheckpoint();
          if (
            !check.checked ||
            !review.canResubmit ||
            quizRun ||
            saved?.snapshot?.signature !== review.snapshot.signature
          )
            return;
          button.disabled = true;
          const approved = { ...saved, reviewApproved: true };
          GM_setValue(currentCheckpointKey(), approved);
          quizFailureContext = "";
          runAutomaticQuiz(approved, null, true);
        });
        box.append(guide, label, button);
        captureView.append(box);
      }
      if (session.automatic) {
        const progress = document.createElement("p");
        progress.className = "auto-progress";
        progress.setAttribute("role", "status");
        progress.setAttribute("aria-live", "polite");
        progress.textContent = root.querySelector("section p").textContent;
        captureView.append(progress);
        if (session.answerRate) {
          const rate = document.createElement("p");
          rate.className = "hint";
          rate.textContent = session.answerRate + "。实际成绩由平台批改。";
          captureView.append(rate);
        }
        const pageRate = document.createElement("p");
        pageRate.id = "kh-page-answer-rate";
        pageRate.className = "hint";
        pageRate.textContent = session.pageAnswerRate || "";
        captureView.append(pageRate);
        const table = document.createElement("table");
        table.className = "cx-auto-quiz-answers";
        table.innerHTML = `<caption>系统作答情况</caption><thead><tr>
          <th scope="col">题号</th><th scope="col" id="quiz-answer-source">模型建议</th><th scope="col" id="quiz-answer-selected">页面勾选</th>
        </tr></thead><tbody></tbody>`;
        captureView.append(table);
        if (session.mismatch) {
          const mismatch = session.mismatch;
          const panel = document.createElement("details");
          panel.id = "quiz-match-diff";
          panel.open = true;
          const title = document.createElement("summary");
          title.textContent =
            "第 " + mismatch.questionId.slice(1) + " 题匹配差异";
          panel.append(title);
          const current = document.createElement("p");
          current.dataset.role = "current-stem";
          current.textContent = "重做页题干：" + mismatch.current.stem;
          panel.append(current);
          for (const saved of mismatch.platform) {
            const candidate = document.createElement("p");
            candidate.dataset.role = "platform-stem";
            candidate.textContent = "平台保存题干：" + saved.stem;
            panel.append(candidate);
          }
          const fields = document.createElement("textarea");
          fields.id = "quiz-match-report";
          fields.readOnly = true;
          fields.rows = 5;
          fields.style.cssText =
            "box-sizing:border-box;width:100%;font:12px/1.5 monospace";
          fields.setAttribute("aria-label", "题目匹配核对信息");
          fields.value = JSON.stringify(mismatch, null, 2);
          const copy = document.createElement("button");
          copy.id = "quiz-match-copy";
          copy.type = "button";
          copy.textContent = "复制核对信息（不请求 API）";
          const copied = document.createElement("p");
          copied.setAttribute("role", "status");
          copy.addEventListener("click", () => {
            if (!navigator.clipboard?.writeText) {
              fields.focus();
              fields.select();
              copied.textContent = "已选中核对信息，按 Ctrl+C 复制";
              return;
            }
            navigator.clipboard.writeText(fields.value).then(
              () => {
                copied.textContent = "已复制核对信息";
              },
              () => {
                fields.focus();
                fields.select();
                copied.textContent = "已选中核对信息，按 Ctrl+C 复制";
              },
            );
          });
          const review = session.platformReview;
          if (review) {
            title.textContent = "核对特殊字体题目的选项";
            const guide = document.createElement("p");
            guide.textContent =
              "请对照答题页，核对下列每题的题干和每个选项字母对应的文字。确认后，脚本会按保存的平台答案修正并提交。";
            panel.append(guide);
            for (const row of review.rows) {
              const question = document.createElement("p");
              question.textContent = [
                "第 " + row.id.slice(1) + " 题　" + row.stem,
                ...row.options.map((option) => option.key + "　" + option.text),
                "平台答案　" + row.choices.join("、"),
              ].join("\n");
              question.style.whiteSpace = "pre-wrap";
              panel.append(question);
            }
            const label = document.createElement("label");
            const check = document.createElement("input");
            check.type = "checkbox";
            check.id = "quiz-confirm-platform-order-check";
            label.append(check, " 我已核对这些题干以及每个字母对应的选项");
            const confirm = document.createElement("button");
            confirm.type = "button";
            confirm.id = "quiz-confirm-platform-order";
            confirm.textContent = "按平台答案修正并提交";
            confirm.disabled = true;
            check.addEventListener("change", () => {
              confirm.disabled = !check.checked;
            });
            confirm.addEventListener("click", () => {
              if (!check.checked || quizRun) return;
              confirm.disabled = true;
              check.disabled = true;
              const saved = savedQuizCheckpoint();
              if (saved?.stage !== "retry") {
                status("平台答案记录已过期，请返回成绩页重新读取");
                return;
              }
              quizFailureContext = "";
              runAutomaticQuiz(saved, review, true);
            });
            panel.append(label, confirm);
          }
          panel.append(copy, fields, copied);
          captureView.append(panel);
        }
        if (session.answerReview?.length) {
          const problems = session.answerReview;
          const hasChoices = problems.some(
            (problem) => problem.kind !== "fill",
          );
          const review = document.createElement("div");
          review.className = "fill-review";
          review.setAttribute("role", "group");
          review.setAttribute(
            "aria-label",
            hasChoices ? "补全待核对答案" : "补全填空答案",
          );
          review.style.cssText =
            "display:grid;gap:10px;border-top:1px solid #dce9e4;padding-top:12px";
          const jump = document.createElement("button");
          jump.type = "button";
          jump.id = "fill-review-open";
          jump.textContent = hasChoices ? "补全待核对答案" : "补全填空";
          jump.addEventListener("click", () => {
            review.scrollIntoView({ block: "start" });
            review
              .querySelector("input,textarea")
              ?.focus({ preventScroll: true });
          });
          const requestAgain = document.createElement("button");
          requestAgain.type = "button";
          requestAgain.id = "fill-review-new-api";
          requestAgain.textContent = "重新请求 API";
          requestAgain.addEventListener("click", () =>
            root.querySelector("#quiz-new-api")?.click(),
          );
          header.append(jump, requestAgain);
          const intro = document.createElement("p");
          intro.textContent =
            "补齐下列答案后即可使用已保存的答案提交，无需再次调用 API。";
          review.append(intro);
          for (const problem of problems) {
            const question = session.questions.find(
              (item) => item.id === problem.id,
            );
            const answer = session.answers?.find(
              (item) => item.id === problem.id,
            );
            const heading = document.createElement("p");
            heading.textContent = problem.message;
            review.append(heading);
            if (question.kind !== "fill") {
              const group = document.createElement("fieldset");
              group.id = "choice-review-" + question.id;
              group.style.cssText =
                "display:grid;gap:4px;min-width:0;margin:0;border:1px solid #dce9e4;border-radius:6px";
              const legend = document.createElement("legend");
              const encoded = session.encodedQuestions?.includes(question.id);
              legend.textContent =
                "第 " +
                question.id.slice(1) +
                " 题 · " +
                (encoded
                  ? "请对照答题页或截图"
                  : question.stem || "请对照答题页");
              group.append(legend);
              for (const option of question.options) {
                const label = document.createElement("label");
                const input = document.createElement("input");
                input.type =
                  question.kind === "multiple" ? "checkbox" : "radio";
                input.name = group.id;
                input.value = option.key;
                input.checked = answer?.choices?.includes(option.key) || false;
                label.append(
                  input,
                  " " +
                    option.key +
                    (encoded || question.kind === "judge"
                      ? ""
                      : " " + optionBody(option)),
                );
                group.append(label);
              }
              review.append(group);
              continue;
            }
            for (let index = 0; index < question.blankCount; index++) {
              const label = document.createElement("label");
              label.textContent =
                "第 " +
                question.id.slice(1) +
                " 题 · 第 " +
                (index + 1) +
                " 空";
              const input = document.createElement("textarea");
              input.dataset.questionId = question.id;
              input.dataset.blankIndex = String(index);
              input.rows = 2;
              input.style.cssText =
                "display:block;box-sizing:border-box;width:100%;font:inherit;padding:7px";
              input.value =
                typeof answer?.choices?.[index] === "string"
                  ? answer.choices[index]
                  : "";
              label.append(input);
              review.append(label);
            }
          }
          const continueButton = document.createElement("button");
          continueButton.id = hasChoices
            ? "answer-review-continue"
            : "fill-review-continue";
          continueButton.type = "button";
          continueButton.textContent = hasChoices
            ? "确认答案并提交"
            : "确认填空并继续";
          const reviewFeedback = document.createElement("p");
          reviewFeedback.setAttribute("role", "status");
          continueButton.addEventListener("click", () => {
            if (quizRun) return;
            const saved = savedQuizCheckpoint();
            if (
              saved?.stage !== "review" ||
              saved.snapshot.signature !== session.signature
            ) {
              reviewFeedback.textContent =
                "保存的答案已过期或题目已变化，请重新获取答案";
              return;
            }
            const replacements = new Map(
              problems.map((problem) => {
                const choices =
                  problem.kind === "fill"
                    ? [...review.querySelectorAll("textarea")]
                        .filter(
                          (input) => input.dataset.questionId === problem.id,
                        )
                        .map((input) => input.value.trim())
                    : [
                        ...review
                          .querySelector("#choice-review-" + problem.id)
                          .querySelectorAll("input:checked"),
                      ].map((input) => input.value);
                return [problem.id, { id: problem.id, choices, certain: true }];
              }),
            );
            const answers = saved.answers.map(
              (answer) => replacements.get(answer.id) || answer,
            );
            try {
              validateAnswers(session.questions, answers);
            } catch (error) {
              reviewFeedback.textContent = error.message;
              return;
            }
            const updated = { ...saved, answers };
            GM_setValue(currentCheckpointKey(), updated);
            quizFailureContext = "";
            runAutomaticQuiz(updated, null, true);
          });
          review.append(continueButton, reviewFeedback);
          captureView.append(review);
        }
      }
      const help = document.createElement("p");
      const imageHelp =
        "点击图片复制，按 Ctrl + V 粘贴。多张图片请逐张复制和粘贴。";
      help.textContent = session.automatic
        ? "下方是作答前的截图。" + imageHelp
        : imageHelp;
      let images = captureView;
      if (session.automatic && session.pages.length) {
        images = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "截图（" + session.pages.length + " 张）";
        images.append(summary);
        captureView.append(images);
      }
      if (session.pages.length) images.append(help);
      captureView.append(feedback);
      for (const error of session.errors) {
        const message = document.createElement("p");
        message.textContent = error;
        captureView.append(message);
      }
      session.pages.forEach((page, index) => {
        const figure = document.createElement("figure");
        const caption = document.createElement("figcaption");
        caption.textContent = "第 " + (index + 1) + " 张 · 点击图片复制";
        const image = document.createElement("img");
        image.alt = "题目截图 " + (index + 1);
        image.src = page;
        image.tabIndex = 0;
        image.setAttribute("role", "button");
        image.setAttribute("aria-label", "复制第 " + (index + 1) + " 张图片");
        image.title = "点击复制这张图片";
        image.addEventListener("click", () => copyCurrent(index, image));
        image.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            copyCurrent(index, image);
          }
        });
        imageControls.push({ image, caption });
        figure.append(caption, image);
        images.append(figure);
      });
      root.append(captureView);
      if (session.automatic) {
        renderQuizAnswers(session);
        renderQuizMode();
      }
      captureButton.disabled = pending;
      button.disabled = pending && !quizRun;
      if (!session.automatic) {
        if (pending) {
          status(
            session.discovering
              ? "正在刷新题目识别，自动跳转已暂停"
              : "正在截图，连播和自动跳转已暂停",
            "screenshot",
          );
        } else {
          const code = session.empty
            ? "screenshot_empty"
            : !session.pages.length
              ? "screenshot_failed"
              : session.errors.length
                ? "screenshot_partial"
                : "screenshot_ready";
          status(logMessages[code][1], code);
        }
      }
    };
    renderLicense = () => {
      setText(licenseSummary, balanceStatus());
      const disabled = Boolean(
        captureSession?.discovering || captureSession?.pending.size,
      );
      if (captureButton.disabled !== disabled)
        captureButton.disabled = disabled;
      const state = settingsView?.querySelector("#license-state");
      if (state && !checkingLicense) setText(state, balanceStatus());
      settingsView?.showLicenseDetails?.();
      settingsView?.showTrial?.();
    };
    renderButton();
    renderQuizMode();
    const savedQuiz = savedQuizCheckpoint();
    status(enabled ? "正在寻找视频；必要时请先手动播放一次" : "连播已停止");
    const page = studyPageIdentity();
    let context = JSON.stringify(page);
    let knownPosition = navigationPosition(page);
    let restoredAttempt = restorePendingNavigation();
    restoredBackward = Boolean(
      restoredAttempt &&
        positionMovesBackward(restoredAttempt.from, knownPosition),
    );
    if (confirmNavigationAttempt(restoredAttempt, knownPosition))
      restoredAttempt = null;
    if (
      !restoredBackward &&
      localFeaturesAllowed() &&
      autoQuiz &&
      savedQuiz &&
      !savedQuiz.paused
    )
      setTimeout(() => runAutomaticQuiz(savedQuiz), 600);
    syncPage = () => {
      const current = studyPageIdentity();
      const currentContext = JSON.stringify(current);
      if (currentContext === context) return;
      context = currentContext;
      const position = navigationPosition(current);
      const changedNavigation = confirmedPageChange(knownPosition, position);
      const attempt = navigationIntent?.attempt || restoredAttempt;
      const movedBackward = Boolean(
        attempt && positionMovesBackward(attempt.from, position),
      );
      if (
        restoredAttempt &&
        (navigationIntent?.attempt ||
          restoredAttempt.expires <= Date.now() ||
          confirmNavigationAttempt(restoredAttempt, position))
      )
        restoredAttempt = null;
      if (changedNavigation) knownPosition = position;
      else {
        // Retain the last visible position while the course layout is being redrawn.
        if (position.chapter) knownPosition.chapter = position.chapter;
        if (position.tab) knownPosition.tab = position.tab;
        if (position.cards.length) knownPosition.cards = position.cards;
      }
      // Titles and same-route cards can be redrawn while the current task is stable.
      // Keep its settling time and let the next scan recheck actual completion and loading.
      if (!changedNavigation) {
        refreshStudyContext();
        return;
      }
      const wasMoving = moving || pageAdvanceAttempted;
      videoQuizGeneration++;
      cancelVideoQuestion();
      localActiveVideo = null;
      broadcastPlayback();
      remoteVideos.clear();
      quizFrames.clear();
      completedQuizSources.clear();
      active = null;
      firstPlaybackTask = null;
      sawEnd = false;
      studyQuizProgress = "";
      displayedMediaId = null;
      previousCompletionMarkers = new WeakSet(
        navigationIntent?.completionMarkers || [],
      );
      previousCardsDocuments = new WeakMap(
        navigationIntent?.cardsDocuments || [],
      );
      if (navigationIntent?.attempt) {
        confirmNavigationAttempt(navigationIntent.attempt, position);
        savePendingNavigation(null);
      }
      moving = false;
      navigationIntent = null;
      quizSkipped = false;
      quizOutcomeOnPage = "";
      quizFailureContext = "";
      pageAdvanceAttempted = false;
      pageArrived = Date.now();
      readyToAdvanceSince = 0;
      clearTimeout(quizTimer);
      quizTimer = null;
      refreshStudyContext();
      if (movedBackward) {
        setPlaybackEnabled(false);
        status(
          "自动翻页回到了前一页，已暂停，请从目录打开正确内容",
          "navigation_backward",
        );
        return;
      }
      if (wasMoving)
        status("已确认进入新页面，正在识别当前页任务", "navigation_ok");
      if (resumePlaybackAfterQuizNavigation()) return;
      if (!wasMoving && (enabled || quizRun))
        status(
          quizRun ? "自动测验处理中，连播暂时暂停" : "正在识别当前页的任务点…",
        );
    };
    setInterval(syncPage, 1500);
  }

  if (controllerPage && agreed()) {
    const syncBalance = () =>
      refreshAssistant().catch((error) => {
        if (hasAiBalance()) {
          balanceMessage = error.message;
          renderLicense();
        }
      });
    void syncBalance();
    let lastPaidBalanceSync = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      if (trialSelected()) void syncBalance();
      else if (Date.now() - lastPaidBalanceSync >= 120000) {
        lastPaidBalanceSync = Date.now();
        void syncBalance();
      }
    });
    const savedPlayback = GM_getValue("enabled-" + COURSE_ID, null);
    if (restoredBackward) {
      setPlaybackEnabled(false);
      status(
        "自动翻页回到了前一页，已暂停，请从目录打开正确内容",
        "navigation_backward",
      );
    } else if (!quizRun && savedPlayback === true)
      setPlaybackEnabled(true, false);
    else if (!quizRun && savedPlayback === null) setPlaybackEnabled(true);
  }
  renderLicense();
  setInterval(() => {
    leaseTick();
    if (!controllerPage && configured && !executorOwned()) {
      enabled = false;
      cancelVideoQuestion();
      for (const media of localVideos.values())
        if (!media.paused) media.pause();
    }
  }, 3000);
  if (controllerPage) {
    checkUpdatesWhenDue();
    setInterval(checkUpdatesWhenDue, 30000);
  }
  scan();
  let lastScanAt = 0,
    mutationScanTimer = null;
  const scheduledScan = () => {
    const interval = document.hidden && !enabled && !quizRun ? 10000 : 2000;
    if (Date.now() - lastScanAt < interval) return;
    lastScanAt = Date.now();
    scan();
  };
  setInterval(scheduledScan, 2000);
  const taskChangeSelector =
    "video,audio,iframe,.ans-cc,.ans-attach-ct,.ans-job,.ans-job-icon,[data-task-status],[data-task-type]," +
    '[aria-busy],[aria-selected],[title*="任务点"],[aria-label*="任务点"],.loading,.loadingMask,.loading-mask,' +
    [nativeNextChapter, finishedChapterBadge, pendingChapterBadge].join(",");
  const textAffectsNavigation = (text) => {
    const label = String(text || "").trim();
    return (
      label.length <= 40 &&
      (completeTaskLabel.test(label) ||
        nextControlLabel.test(label) ||
        /^(?:任务点|任务未完成|未完成任务点)|(?:加载|载入)[中…]?$/.test(label))
    );
  };
  const scheduleMutationScan = () => {
    if (mutationScanTimer !== null) return;
    mutationScanTimer = setTimeout(() => {
      mutationScanTimer = null;
      lastScanAt = 0;
      scheduledScan();
    }, 100);
  };
  const mediaObserver = new MutationObserver((records) => {
    const watchTasks = enabled || Boolean(quizPlaybackSuspension);
    for (const record of records) {
      if (
        watchTasks &&
        (record.type !== "attributes" ||
          ["title", "aria-label", "data-task-status"].includes(
            record.attributeName,
          ))
      ) {
        const target =
          record.target.nodeType === 1
            ? record.target
            : record.target.parentElement;
        previousCompletionMarkers.delete(target);
      }
      if (mutationScanTimer !== null) continue;
      if (
        watchTasks &&
        ((record.type === "attributes" &&
          record.target.matches?.(taskChangeSelector)) ||
          (record.type === "characterData" &&
            textAffectsNavigation(record.target.data)))
      ) {
        scheduleMutationScan();
        continue;
      }
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        const selector = watchTasks
          ? taskChangeSelector
          : "video,audio,iframe,.ans-attach-ct";
        if (
          node.matches?.(selector) ||
          node.querySelector?.(selector) ||
          (watchTasks && textAffectsNavigation(node.textContent))
        ) {
          scheduleMutationScan();
          break;
        }
      }
    }
  });
  mediaObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "class",
      "hidden",
      "src",
      "aria-busy",
      "aria-selected",
      "aria-disabled",
      "data-task-status",
      "title",
      "aria-label",
    ],
  });
  document.addEventListener(
    "load",
    (event) => {
      if (
        event.target.tagName === "IFRAME" &&
        (enabled || quizPlaybackSuspension)
      )
        scheduleMutationScan();
    },
    true,
  );
  const rescanPage = () => {
    if (isTop && !document.hidden && enabled && executorOwned())
      broadcastPlayback(true);
    lastScanAt = 0;
    scheduledScan();
  };
  document.addEventListener("visibilitychange", rescanPage);
  window.addEventListener("pageshow", async (event) => {
    if (!event.persisted) return;
    const resume = resumeAfterPageRestore;
    resumeAfterPageRestore = false;
    if (resume && !executorOwned()) {
      enabled = false;
      renderButton();
      if (GM_getValue("enabled-" + COURSE_ID, true) === false) {
        status("连播已停止");
        return;
      }
      if (!(await acquireExecutor())) {
        showLeaseUnavailable();
        return;
      }
      if (
        !localFeaturesAllowed() ||
        GM_getValue("enabled-" + COURSE_ID, true) === false
      ) {
        releaseExecutor();
        status("连播已停止");
        return;
      }
      enabled = true;
      renderButton();
    }
    rescanPage();
  });
  diagnosticProvider = () => {
    const holder = GM_getValue(leaseKey, null);
    const timing = quizTiming();
    return {
      settings: {
        rate: playbackRate,
        muted: mutePlayback,
        studyMode,
        videoMode: videoQuizMode,
        optionMs: timing.option,
        questionMs: timing.question,
        submitMs: timing.submit,
        autoSubmit: quizAutoSubmit,
        minimumRate: quizMinimumRate,
      },
      state: {
        enabled,
        lease:
          holder?.expires > Date.now()
            ? holder.owner === leaseOwner
              ? "owned"
              : "blocked"
            : "unknown",
        phase: diagnosticEvents.at(-1)?.code || "runtime_event",
      },
      media: [...remoteVideos.entries()]
        .filter(([, value]) => ["audio", "video"].includes(value.kind))
        .sort(([a], [b]) => Number(b === active) - Number(a === active))
        .slice(0, 8)
        .map(([key, value]) => ({
          key,
          active: key === active,
          kind: value.kind,
          position: value.currentTime,
          duration: value.duration,
          rate: value.actualPlaybackRate,
          paused: value.paused,
          buffering: value.buffering,
          ageMs: Date.now() - value.seen,
        })),
    };
  };
  setInterval(() => {
    if (enabled && localFeaturesAllowed() && executorOwned())
      handleVideoQuestions();
  }, 650);
})();
