// ==UserScript==
// @name         Emby danmaku extension - Emby style
// @description  Emby弹幕插件 - Emby风格
// @namespace    https://github.com/chen3861229/dd-danmaku
// @author       chen3861229
// @version      1.48-local
// @copyright    2022, RyoLee (https://github.com/RyoLee)
// @license      MIT; https://raw.githubusercontent.com/RyoLee/emby-danmaku/master/LICENSE
// @icon         https://github.githubassets.com/pinned-octocat.svg
// @grant        none
// @match        *://*/web/index.html
// @match        *://*/web/
// ==/UserScript==

(async function () {
    'use strict';
    const singletonKey = '__ddDanmakuExtensionSingleton__';
    if (window[singletonKey]) { return; }
    window[singletonKey] = { version: '1.48-local' };
    // ------ 用户配置 start ------
    let requireDanmakuPath = 'https://danmaku.7o7o.cc/danmaku.min.js';
    // 跨域代理 cf_worker
    let corsProxy = 'https://ddplay-api.7o7o.cc/cors/';
    // ------ 用户配置 end ------
    // note01: 部分 AndroidTV 仅支持最高 ES9 (支持 webview 内核版本 60 以上)
    // note02: url 禁止使用相对路径,非 web 环境的根路径为文件路径,非 http
    // ------ 程序内部使用,请勿更改 start ------
    const openSourceLicense = {
        self: { version: '1.48-local', name: 'Emby Danmaku Extension(Forked from original:1.11)', license: 'MIT License', url: 'https://github.com/chen3861229/dd-danmaku' },
        original: { version: '1.11', name: 'Emby Danmaku Extension', license: 'MIT License', url: 'https://github.com/RyoLee/emby-danmaku' },
        jellyfinFork: { version: '1.52', name: 'Jellyfin Danmaku Extension', license: 'MIT License', url: 'https://github.com/Izumiko/jellyfin-danmaku' },
        danmaku: { version: '2.0.8', name: 'Danmaku', license: 'MIT License', url: 'https://github.com/weizhenye/Danmaku' },
        dandanplayApi: { version: 'v2', name: '弹弹 play API', license: 'MIT License', url: 'https://github.com/kaedei/dandanplay-libraryindex' },
        dandanplayDoc: { version: 'PC', name: '赞助弹弹 play 官方', license: 'None', url: 'https://doc.dandanplay.com/other/donate.html' },
        bangumiApi: { version: '2025-02-5', name: 'Bangumi API', license: 'None', url: 'https://github.com/bangumi/api' },
        embyPluginDanmu: { version: '1.0.2', name: 'EmbyPluginDanmu', license: 'None', url: 'https://github.com/fengymi/emby-plugin-danmu' },
    };
    const dandanplayApi = {
        get prefix() {
            const custom = lsGetItem(lsKeys.customApiPrefix.id);
            if (custom && custom.length > 0 && !lsGetItem(lsKeys.useOfficialApi.id)) {
                return custom;
            }
            // 官方API强制走代理
            return corsProxy + 'https://api.dandanplay.net/api/v2';
        },
        getSearchEpisodes: (anime, episode, tmdbId) => `${dandanplayApi.prefix}/search/episodes?anime=${anime}${episode ? `&episode=${episode}` : ''}${tmdbId ? `&tmdbId=${tmdbId}` : ''}`,
        getComment: (episodeId, chConvert) => `${dandanplayApi.prefix}/comment/${episodeId}?withRelated=true&chConvert=${chConvert}`,
        getExtcomment: (url) => `${dandanplayApi.prefix}/extcomment?url=${encodeURI(url)}`,
        getBangumi: (animeId) => `${dandanplayApi.prefix}/bangumi/${animeId}`,
        posterImg: (animeId) => `https://img.dandanplay.net/anime/${animeId}.jpg`,
    };
    const dandanplayApiCustom = {
        get prefix() {
            const custom = lsGetItem(lsKeys.customApiPrefix.id);
            // 自定义API可以不走代理
            return custom && custom.length > 0 ? custom : corsProxy + 'https://api.dandanplay.net/api/v2';
        },
        getMatchUrl: () => `${dandanplayApiCustom.prefix}/match`,
    };
    const bangumiApi = {
        prefix: 'https://api.bgm.tv/v0',
        accessTokenUrl: 'https://next.bgm.tv/demo/access-token',
        getCharacters: (subjectId) => `${bangumiApi.prefix}/subjects/${subjectId}/characters`,
        // need auth
        getMe: () => `${bangumiApi.prefix}/me`,
        getUserCollection: (userName, subjectId) => `${bangumiApi.prefix}/users/${userName}/collections/${subjectId}`,
        postUserCollection: (subjectId) => `${bangumiApi.prefix}/users/-/collections/${subjectId}`,
        getUserSubjectEpisodeCollection: (subjectId) => `${bangumiApi.prefix}/users/-/collections/${subjectId}/episodes?offset=0&limit=100`,
        putUserEpisodeCollection: (episodeId ) => `${bangumiApi.prefix}/users/-/collections/-/episodes/${episodeId}`,
    };
    const check_interval = 200;
    const LOAD_TYPE = {
        CHECK: 'check',
        INIT: 'init',
        REFRESH: 'refresh',
        RELOAD: 'reload', // 优先走缓存,其余类型走接口
        SEARCH: 'search',
    };
    let isVersionOld = false;
    // htmlVideoPlayerContainer
    let mediaContainerQueryStr = '.graphicContentContainer';
    const notHide = ':not(.hide)';
    const mediaQueryStr = 'video';

    // https://fonts.google.com/icons
    const iconKeys = {
        replay_30: 'replay_30',
        replay_10: 'replay_10',
        replay_5: 'replay_5',
        replay: 'replay',
        reset: 'repeat',
        forward_media: 'forward_media', // electron 中图标不正确,使用 replay 反转
        forward_5: 'forward_5',
        forward_10: 'forward_10',
        forward_30: 'forward_30',
        comment: 'comment',
        comments_disabled: 'comments_disabled',
        switch_on: 'toggle_on',
        switch_off: 'toggle_off',
        setting: 'tune',
        search: 'search',
        done: 'done_all',
        done_disabled: 'remove_done',
        more: 'more_horiz',
        close: 'close',
        refresh: 'refresh',
        block: 'block',
        text_format: 'translate',
        person: 'person',
        sentiment_very_satisfied: 'sentiment_very_satisfied',
        check: 'check',
        edit: 'edit',
    };
    // 此 id 等同于 danmakuTabOpts 内的弹幕信息的 id
    const currentDanmakuInfoContainerId = 'danmakuTab2';
    const tabIframeId = 'danmakuTab5';
    // 菜单 tabs, 为兼容控制器移动, 应避免使用左右布局
    const danmakuTabOpts = [
        { id: 'danmakuTab0', name: '弹幕设置', buildMethod: buildDanmakuSetting },
        { id: 'danmakuTab1', name: '手动匹配', buildMethod: buildSearchEpisode },
        { id: currentDanmakuInfoContainerId, name: '弹幕信息', buildMethod: buildCurrentDanmakuInfo },
        { id: 'danmakuTab3', name: '高级设置', buildMethod: buildProSetting },
        { id: 'danmakuTab4', name: '关于', buildMethod: buildAbout },
        { id: tabIframeId, name: '内嵌网页', hidden: true, buildMethod: buildIframe },
    ];
    // 弹幕类型过滤
    const danmakuTypeFilterOpts = {
        bottom: { id: 'bottom', name: '底部弹幕', },
        top: { id: 'top', name: '顶部弹幕', },
        ltr: { id: 'ltr', name: '从左至右', },
        rtl: { id: 'rtl', name: '从右至左', },
        rolling: { id: 'rolling', name: '滚动弹幕', },
        onlyWhite: { id: 'onlyWhite', name: '彩色弹幕', },
        emoji: { id: 'emoji', name: 'emoji', },
    };
    const danmakuSource = {
        AcFun: { id: 'AcFun', name: 'A站(AcFun)' },
        BiliBili: { id: 'BiliBili', name: 'B站(BiliBili)' },
        DanDanPlay: { id: 'DanDanPlay', name: '弹弹(DanDanPlay)' }, // 无弹幕来源的默认值
        D: { id: 'D', name: 'D' }, // 未知平台
        Gamer: { id: 'Gamer', name: '巴哈(Gamer)' },
        iqiyi: { id: 'iqiyi', name: '爱奇艺(iqiyi)' },
        QQ: { id: 'QQ', name: '腾讯视频(QQ)' },
        Youku: { id: 'Youku', name: '优酷(Youku)' },
        '5dm': { id: '5dm', name: 'D站(5dm)' },
        '异世界动漫': { id: '异世界动漫', name: '异世界动漫' },
    };
    const showSource = {
        source: { id: 'source', name: '来源平台' },
        originalUserId: { id: 'originalUserId', name: '用户ID' },
        cid: { id: 'cid', name: '弹幕CID' }, // 非弹幕 id,唯一性需自行用 uid + cid 拼接的 cuid
    };
    const danmakuEngineOpts = [
        { id: 'canvas', name: 'canvas' },
        { id: 'dom', name: 'dom' },
    ];
    const danmakuChConverOpts = [
        { id: '0', name: '未启用' },
        { id: '1', name: '转换为简体' },
        { id: '2', name: '转换为繁体' },
    ];
    const embyOffsetBtnStyle = 'margin: 0;padding: 0;';
    const timeOffsetBtns = [
        { label: '-30', valueOffset: '-30', iconKey: iconKeys.replay_30,  style: embyOffsetBtnStyle },
        { label: '-10', valueOffset: '-10', iconKey: iconKeys.replay_10,  style: embyOffsetBtnStyle },
        { label: '-5',  valueOffset: '-5',  iconKey: iconKeys.replay_5,   style: embyOffsetBtnStyle },
        { label: '-1',  valueOffset: '-1',  iconKey: iconKeys.replay,     style: embyOffsetBtnStyle },
        { label: '0',   valueOffset: '0',   iconKey: iconKeys.reset,      style: embyOffsetBtnStyle },
        { label: '+1',  valueOffset: '1',   iconKey: iconKeys.replay,     style: embyOffsetBtnStyle + ' transform: rotateY(180deg);' },
        { label: '+5',  valueOffset: '5',   iconKey: iconKeys.forward_5,  style: embyOffsetBtnStyle },
        { label: '+10', valueOffset: '10',  iconKey: iconKeys.forward_10, style: embyOffsetBtnStyle },
        { label: '+30', valueOffset: '30',  iconKey: iconKeys.forward_30, style: embyOffsetBtnStyle },
    ];
    const toastPrefixes = {
        system: '[系统通知] : ',
    };
    const hasToastPrefixes = (comment, prefixes) => Object.values(prefixes).some(prefix => comment.text.startsWith(prefix));
    const getDanmakuComments = (ede) => {
        if (ede.danmaku && ede.danmaku.comments) {
          return ede.danmaku.comments.filter(c => !hasToastPrefixes(c, toastPrefixes));
        }
        return [];
      };
    const danmuListOpts = [
        { id: '0', name: '不展示' , onChange: () => [] },
        { id: '1', name: '屏中', onChange: (ede) => ede.danmaku ? ede.danmaku._.runningList : [] },
        { id: '2', name: '所有', onChange: (ede) => ede.commentsParsed },
        { id: '3', name: '已加载', onChange: getDanmakuComments },
        { id: '4', name: '被过滤', onChange: (ede) => { // 取差集慢,减轻负担,默认不启用
            return ede.commentsParsed.filter(p => !getDanmakuComments(ede).some(c => p.cuid === c.cuid))
        } },
        { id: '5', name: '已相似合并', onChange: (ede) => ede.commentsParsed.filter(p => p.xCount) },
        { id: '100', name: '通知', onChange: (ede) => ede.danmaku ? ede.danmaku.comments.filter(c => hasToastPrefixes(c, toastPrefixes)) : [] },
    ];
    const timeoutCallbackUnitOpts = [
        { id: '0', name: '秒', msRate: 1000 },
        { id: '1', name: '分', msRate: 1000 * 60 },
        { id: '2', name: '时', msRate: 1000 * 60 * 60 },
    ];
    const apiPriorityOpts = [
        { id: 'official', name: '官方API优先' },
        { id: 'custom', name: '自定义API优先' },
    ];
    let timeoutCallbackId;
    const timeoutCallbackClear = () => {
        if (timeoutCallbackId) {
            clearTimeout(timeoutCallbackId);
            timeoutCallbackId = null;
        }
    };
    const timeoutCallbackTypeOpts = [
        { id: '0', name: '不启用' , onChange: () => timeoutCallbackClear() },
        { id: '1', name: '退出播放', onChange: (ms) => {
            timeoutCallbackClear(), timeoutCallbackId = setTimeout(() => { closeEmbyDialog(), Emby.InputManager.trigger('back') }, ms);
        } },
        { id: '2', name: '返回主页', onChange: (ms) => { // Native 播放器不支持.trigger('home'),虽底层一样,但原因未知
            timeoutCallbackClear(), timeoutCallbackId = setTimeout(() => { closeEmbyDialog(), Emby.Page.goHome() }, ms);
        } },
    ];
    const getApiTl = fn => fn.toString().match(/\=>\s*(.*)$/)[1].trim().replace(/`/g, '');
    const labels = {
        enable: '启用',
    };
    const lsKeys = { // id 统一使用 danmaku 前缀
        chConvert: { id: 'danmakuChConvert', defaultValue: 1, name: '简繁转换' },
        switch: { id: 'danmakuSwitch', defaultValue: true, name: '弹幕开关' },
        filterLevel: { id: 'danmakuFilterLevel', defaultValue: 0, name: '过滤强度', min: 0, max: 3, step: 1 },
        heightPercent: { id: 'danmakuHeightPercent', defaultValue: 100, name: '显示区域', min: 3, max: 100, step: 1 },
        fontSizeRate: { id: 'danmakuFontSizeRate', defaultValue: 1, name: '弹幕大小', min: 0.1, max: 3, step: 0.1 },
        fontOpacity: { id: 'danmakuFontOpacity', defaultValue: 1, name: '透明度', min: 0.1, max: 1, step: 0.1 },
        speed: { id: 'danmakuBaseSpeed', defaultValue: 1, name: '速度', min: 0.1, max: 3, step: 0.1 },
        timelineOffset: { id: 'danmakuTimelineOffset', defaultValue: 0, name: '轴偏秒' },
        fontWeight: { id: 'danmakuFontWeight', defaultValue: 400, name: '弹幕粗细', min: 100, max: 1000, step: 100 },
        fontStyle: { id: 'danmakuFontStyle', defaultValue: 0, name: '弹幕斜体', min: 0, max: 2, step: 1 },
        fontFamily: { id: 'danmakuFontFamily', defaultValue: 'sans-serif', name: '字体' },
        danmuList: { id: 'danmakuDanmuList', defaultValue: 0, name: '弹幕列表' },
        typeFilter: { id: 'danmakuTypeFilter', defaultValue: [], name: '屏蔽类型' },
        sourceFilter: { id: 'danmakuSourceFilter', defaultValue: [], name: '屏蔽来源平台' },
        showSource: { id: 'danmakuShowSource', defaultValue: [], name: '显示每条来源' },
        autoFilterCount: { id: 'danmakuAutoFilterCount', defaultValue: 0, name: '自动过滤弹幕数阈值', min: 0, max: 10000, step: 500 },
        mergeSimilarEnable: { id: 'danmakuMergeSimilarEnable', defaultValue: false, name: '合并相似弹幕' },
        mergeSimilarPercent: { id: 'danmakuMergeSimilarPercent', defaultValue: 80, name: '相似度百分比', min: 20, max: 100, step: 1 },
        mergeSimilarTime: { id: 'danmakuMergeSimilarTime', defaultValue: 10, name: '相似度时间窗口秒', min: 1, max: 60, step: 1 },
        filterKeywords: { id: 'danmakuFilterKeywords', defaultValue: '', name: '屏蔽关键词' },
        filterKeywordsEnable: { id: 'danmakuFilterKeywordsEnable', defaultValue: true, name: '屏蔽关键词启用' },
        // removeEmojiEnable: { id: 'danmakuRemoveEmojiEnable', defaultValue: false, name: '移除弹幕中的emoji' },
        engine: { id: 'danmakuEngine', defaultValue: 'canvas', name: '弹幕引擎' },
        osdTitleEnable: { id: 'danmakuOsdTitleEnable', defaultValue: false, name: '播放界面右下角显示弹幕信息' },
        osdLineChartEnable: { id: 'danmakuOsdLineChartEnable', defaultValue: false, name: '弹幕高能进度条' },
        osdLineChartSkipFilter: { id: 'danmakuOsdLineChartSkipFilter', defaultValue: false, name: '弹幕高能进度条免过滤' },
        osdLineChartTime: { id: 'danmakuOsdLineChartTime', defaultValue: 10, name: '弹幕高能进度条颗粒度秒', min: 1, max: 60, step: 1  },
        osdHeaderClockEnable: { id: 'danmakuOsdHeaderClockEnable', defaultValue: false, name: '播放界面头中显示时钟' },
        timeoutCallbackUnit: { id: 'danmakuTimeoutCallbackUnit', defaultValue: 1, name: '定时单位' },
        timeoutCallbackValue: { id: 'danmakuTimeoutCallbackValue', defaultValue: 0, name: '定时值' },
        bangumiEnable: { id: 'danmakuBangumiEnable', defaultValue: false, name: '启用并填写个人令牌' },
        bangumiToken: { id: 'danmakuBangumiToken', defaultValue: '', name: '个人令牌' },
        bangumiPostPercent: { id: 'danmakuBangumiPostPercent', defaultValue: 95, name: '时长比', min: 1, max: 99, step: 1 },
        consoleLogEnable: { id: 'danmakuConsoleLogEnable', defaultValue: false, name: '控制台日志' },
        useFetchPluginXml: { id: 'danmakuUseFetchPluginXml', defaultValue: false, name: '加载媒体服务端xml弹幕' },
        // refreshPluginXml: { id: 'danmakuRefreshPluginXml', defaultValue: false, name: '加载前刷新媒体服务端xml弹幕' },
        debugShowDanmakuWrapper: { id: 'danmakuDebugShowDanmakuWrapper', defaultValue: false, name: '弹幕容器边界' },
        debugShowDanmakuCtrWrapper: { id: 'danmakuDebugShowDanmakuCtrWrapper', defaultValue: false, name: '按钮容器边界' },
        debugReverseDanmu: { id: 'danmakuDebugReverseDanmu', defaultValue: false, name: '反转弹幕方向' },
        debugRandomDanmuColor: { id: 'danmakuDebugRandomDanmuColor', defaultValue: false, name: '随机弹幕颜色' },
        debugForceDanmuWhite: { id: 'danmakuDebugForceDanmuWhite', defaultValue: false, name: '强制弹幕白色' },
        debugTopBottomToScroll: { id: 'danmakuDebugTopBottomToScroll', defaultValue: false, name: '顶底弹幕滚动' },
        debugGenerateLarge: { id: 'danmakuDebugGenerateLarge', defaultValue: false, name: '测试大量弹幕' },
        debugDialogHyalinize: { id: 'danmakuDebugDialogHyalinize', defaultValue: false, name: '透明弹窗背景' },
        debugDialogWindow: { id: 'danmakuDebugDialogWindow', defaultValue: false, name: '弹窗窗口化' },
        debugDialogRight: { id: 'danmakuDebugDialogRight', defaultValue: false, name: '弹窗靠右布局' }, // Emby Android 上暂时存在 bug
        debugTabIframeEnable: { id: 'danmakuDebugTabIframeEnable', defaultValue: false, name: '打开内嵌网页' },
        debugH5VideoAdapterEnable: { id: 'danmakuDebugH5VideoAdapterEnable', defaultValue: false, name: '查看视频适配器情况' },
        debugDanmuAnywhereEnable: { id: 'danmakuDebugDanmuAnywhereEnable', defaultValue: false, name: '在任意处测试弹幕' },
        quickDebugOn: { id: 'danmakuQuickDebugOn', defaultValue: false, name: '快速调试' },
        customeCorsProxyUrl: { id: 'danmakuCustomeCorsProxyUrl', defaultValue: corsProxy, name: '跨域代理前缀' },
        customeDanmakuUrl: { id: 'danmakuCustomeDanmakuUrl', defaultValue: requireDanmakuPath, name: '弹幕引擎依赖' },
        customeGetCommentUrl: { id: 'danmakuCustomeGetCommentUrl', defaultValue: getApiTl(dandanplayApi.getComment), name: '获取指定弹幕库的所有弹幕' },
        customeGetExtcommentUrl: { id: 'danmakuCustomeGetExtcommentUrl', defaultValue: getApiTl(dandanplayApi.getExtcomment), name: '获取指定第三方url的弹幕' },
        customePosterImgUrl: { id: 'danmakuCustomePosterImgUrl', defaultValue: getApiTl(dandanplayApi.posterImg), name: '媒体海报' },
        customApiPrefix: { id: 'danmakuCustomApiPrefix', defaultValue: '', name: '自定义弹弹play API地址' },
        useOfficialApi: { id: 'danmakuUseOfficialApi', defaultValue: true, name: '使用官方API' },
        useCustomApi: { id: 'danmakuUseCustomApi', defaultValue: false, name: '使用自定义API' },
        apiPriority: { id: 'danmakuApiPriority', defaultValue: ['official', 'custom'], name: 'API 优先级' },
    };
    const lsLocalKeys = {
        animePrefix: '_anime_id_rel_',
        animeSeasonPrefix: '_anime_season_rel_',
        animeEpisodePrefix: '_episode_id_rel_',
        bangumiEpInfoPrefix: '_bangumi_episode_id_rel_',
        bangumiMe: '_bangumi_me',
        // customApiPrefix
        apiPrefix: '_api_',
    };
    const eleIds = {
        danmakuSwitchBtn: 'danmakuSwitchBtn',
        danmakuCtr: 'danmakuCtr',
        danmakuWrapper: 'danmakuWrapper',
        h5VideoAdapter: 'h5VideoAdapter',
        dialogContainer: 'dialogContainer',
        danmakuSwitchDiv: 'danmakuSwitchDiv',
        danmakuSwitch: 'danmakuSwitch',
        filterLevelDiv: 'filterLevelDiv',
        danmakuSearchNameDiv: 'danmakuSearchNameDiv',
        danmakuSearchName: 'danmakuSearchName',
        danmakuSearchBtn: 'danmakuSearchBtn',
        danmakuEpisodeFlag: 'danmakuEpisodeFlag',
        danmakuAnimeDiv: 'danmakuAnimeDiv',
        danmakuSwitchEpisode: 'danmakuSwitchEpisode',
        danmakuEpisodeNumDiv: 'danmakuEpisodeNumDiv',
        danmakuEpisodeLoad: 'danmakuEpisodeLoad',
        danmakuRemark: 'danmakuRemark',
        danmakuAnimeSelect: 'danmakuAnimeSelect',
        danmakuEpisodeNumSelect: 'danmakuEpisodeNumSelect',
        searchImgDiv: 'searchImgDiv',
        searchImg: 'searchImg',
        searchApiSource: 'searchApiSource',
        apiCheckboxListDiv: 'apiCheckboxListDiv',
        apiPriorityDiv: 'apiPriorityDiv',
        customApiPrefixInputDiv: 'customApiPrefixInputDiv',
        clearLocalMatchCacheBtn: 'clearLocalMatchCacheBtn',
        extCommentSearchDiv: 'extCommentSearchDiv',
        extUrlsDiv: 'extUrlsDiv',
        currentMatchedDiv: 'currentMatchedDiv',
        filteringDanmaku: 'filteringDanmaku',
        danmakuTypeFilterDiv: 'danmakuTypeFilterDiv',
        danmakuTypeFilterSelectName: 'danmakuTypeFilterSelectName',
        danmakuSourceFilterDiv: 'danmakuSourceFilterDiv',
        danmakuSourceFilterSelectName: 'danmakuSourceFilterSelectName',
        danmakuShowSourceDiv: 'danmakuShowSourceDiv',
        danmakuShowSourceSelectName: 'danmakuShowSourceSelectName',
        danmakuAutoFilterCountDiv: 'danmakuAutoFilterCountDiv',
        danmakuFilterProDiv: 'danmakuFilterProDiv',
        mergeSimilarPercentDiv: "mergeSimilarPercentDiv",
        mergeSimilarTimeDiv: "mergeSimilarTimeDiv",
        posterImgDiv: 'posterImgDiv',
        danmuListDiv: 'danmuListDiv',
        danmuListText: 'danmakuListText',
        extInfoCtrlDiv: 'extInfoCtrlDiv',
        extInfoDiv: 'extInfoDiv',
        characterImgHeihtDiv: 'characterImgHeihtDiv',
        characterImgHeihtLabel: 'characterImgHeihtLabel',
        charactersDiv: 'charactersDiv',
        filterKeywordsDiv: 'filterKeywordsDiv',
        danmakuChConverDiv: 'danmakuChConverDiv',
        danmakuEngineDiv: 'danmakuEngineDiv',
        heightPercentDiv: 'heightPercentDiv',
        danmakuSizeDiv: 'danmakuSizeDiv',
        danmakuOpacityDiv: 'danmakuOpacityDiv',
        danmakuSpeedDiv: 'danmakuSpeedDiv',
        danmakuFontWeightDiv: 'danmakuFontWeightDiv',
        danmakuFontStyleDiv: 'danmakuFontStyleDiv',
        timelineOffsetDiv: 'timelineOffsetDiv',
        fontFamilyCtrl: 'fontFamilyCtrl',
        fontFamilyDiv: 'fontFamilyDiv',
        fontFamilyLabel: 'fontFamilyLabel',
        fontFamilySelect: 'fontFamilySelect',
        fontFamilyInput: 'fontFamilyInput',
        fontStylePreview: 'fontStylePreview',
        settingsCtrl: 'settingsCtrl',
        settingsText: 'settingsText',
        settingsImportBtn: 'settingsImportBtn',
        settingReloadBtn: 'settingReloadBtn',
        filterKeywordsEnableId: 'filterKeywordsEnableId',
        filterKeywordsId: 'filterKeywordsId',
        timeoutCallbackDiv: 'timeoutCallbackDiv',
        timeoutCallbackLabel: 'timeoutCallbackLabel',
        timeoutCallbackTypeDiv: 'timeoutCallbackTypeDiv',
        timeoutCallbackUnitDiv: 'timeoutCallbackUnitDiv',
        bangumiEnableLabel: 'bangumiEnableLabel',
        bangumiSettingsDiv: 'bangumiSettingsDiv',
        bangumiTokenInput: 'bangumiTokenInput',
        bangumiTokenInputDiv: 'bangumiTokenInputDiv',
        bangumiTokenLabel: 'bangumiTokenInputLabel',
        bangumiTokenLinkDiv: 'bangumiTokenLinkDiv',
        bangumiPostPercentDiv: 'bangumiPostPercentDiv',
        customeUrlsDiv: 'customeUrlsDiv',
        customeCorsProxyDiv: 'customeCorsProxyDiv',
        customeDanmakuDiv: 'customeDanmakuDiv',
        customeGetCommentDiv: 'customeGetCommentDiv',
        customeGetExtcommentDiv: 'customeGetExtcommentDiv',
        customePosterImgDiv: 'customePosterImgDiv',
        consoleLogCtrl: 'consoleLogCtrl',
        consoleLogInfo: 'consoleLogInfo',
        consoleLogText: 'consoleLogText',
        consoleLogTextInput: 'consoleLogTextInput',
        consoleLogCountLabel: 'consoleLogCountLabel',
        debugCheckbox: 'debugCheckbox',
        debugButton: 'debugButton',
        tabIframe: 'tabIframe',
        tabIframeHeightDiv: 'tabIframeHeightDiv',
        tabIframeHeightLabel: 'tabIframeHeightLabel',
        tabIframeCtrlDiv: 'tabIframeCtrlDiv',
        tabIframeSrcInputDiv: 'tabIframeSrcInputDiv',
        openSourceLicenseDiv: 'openSourceLicenseDiv',
        videoOsdDanmakuTitle: 'videoOsdDanmakuTitle',
        extCheckboxDiv: 'extCheckboxDiv',
        osdCheckboxDiv: 'osdCheckboxDiv',
        osdLineChartDiv: 'osdLineChartDiv',
        osdLineChartTimeDiv: "osdLineChartTimeDiv",
        danmuPluginDiv: 'danmuPluginDiv',
        danmakuSettingBtnDebug: 'danmakuSettingBtnDebug',
        progressBarLineChart: 'progressBarLineChart',
    };
    // 播放界面下方按钮
    const mediaBtnOpts = [
        { id: eleIds.danmakuSwitchBtn, label: '弹幕开关', iconKey: iconKeys.comment, onClick: doDanmakuSwitch },
        { label: '弹幕设置', iconKey: iconKeys.setting, onClick: createDialog },
    ];
    const customeUrlMsg1 = '限弹弹 play API 兼容结构';
    const customeUrl = {
        init: () => customeUrl.mapping.map(obj => obj.rewrite(lsGetItem(obj.lsKey.id))),
        mapping: [
            { divId: eleIds.customeDanmakuDiv, lsKey: lsKeys.customeDanmakuUrl, rewrite: (tl) => {requireDanmakuPath = tl; }
                , msg1: `限 ${openSourceLicense.danmaku.url} 兼容结构`
                , msg2: `Danmaku 依赖路径,index.html 引入的和篡改猴环境不会使用到,依赖已内置,
                        仅在被 CustomCssJS 执行的特殊环境下使用,支持相对/绝对/网络路径,
                        默认是相对路径等同 https://emby/web/ 和 /system/dashboard-ui/ ,非浏览器客户端必须使用网络路径`  },
            { divId: eleIds.customeCorsProxyDiv, lsKey: lsKeys.customeCorsProxyUrl, rewrite: (tl) => { corsProxy = tl; }
                , msg1: '仅弹弹 play API 跨域使用,限 URL 前缀反代方式,例如 cf_worker'
                , msg2: '以下共用变量: { dandanplayApi.prefix: 反代前缀拼接的弹弹 play API 路径前缀, }' },
            { divId: eleIds.customeGetCommentDiv, lsKey: lsKeys.customeGetCommentUrl, rewrite: (tl) => {
                dandanplayApi.getComment = (episodeId, chConvert) => eval('`' + tl + '`');
            }, msg1: customeUrlMsg1, msg2: '变量: { episodeId: 章节 ID, chConvert: 简繁转换, }' },
            { divId: eleIds.customeGetExtcommentDiv, lsKey: lsKeys.customeGetExtcommentUrl, rewrite: (tl) => {
                dandanplayApi.getExtcomment = (url) => eval('`' + tl + '`');
            }, msg1: customeUrlMsg1, msg2: '变量: { url: 附加弹幕输入框中的网址, }' },
            { divId: eleIds.customePosterImgDiv, lsKey: lsKeys.customePosterImgUrl, rewrite: (tl) => {
                dandanplayApi.posterImg = (animeId) => eval('`' + tl + '`');
            }, msg1: customeUrlMsg1, msg2: '变量: { animeId: 弹弹 play 的作品 ID, }' },
        ],
    };
    // emby ui class
    const classes = {
        dialogContainer: 'dialogContainer',
        dialogBackdropOpened: 'dialogBackdropOpened',
        dialogBlur: 'dialog-blur', // Emby Theater (魔改版)上的毛玻璃背景
        dialog: 'dialog',
        formDialogHeader: 'formDialogHeader',
        formDialogFooter: 'formDialogFooter',
        formDialogFooterItem: 'formDialogFooterItem',
        dialogFullscreen: 'dialog-fullscreen',
        dialogFullscreenLowres: 'dialog-fullscreen-lowres', // Emby Android (魔改版)特殊全屏
        videoOsdTitle: 'videoOsdTitle', // 播放页媒体次级标题
        videoOsdBottomButtons: 'videoOsdBottom-buttons', // 新老客户端播放页通用的底部按钮,但在 TV 下是 hide
        videoOsdBottomButtonsTopRight: 'videoOsdBottom-buttons-topright', // 新客户端播放页右上方的按钮
        videoOsdBottomButtonsRight: 'videoOsdBottom-buttons-right', // 老客户端上的右侧按钮
        videoOsdPositionSliderContainer: 'videoOsdPositionSliderContainer',
        cardImageIcon: 'cardImageIcon',
        headerRight: 'headerRight',
        headerUserButton: 'headerUserButton',
        mdlSpinner: 'mdl-spinner',
        collapseContentNav: 'collapseContent navDrawerCollapseContent',
        embyLabel: 'inputLabel',
        embyInput: 'emby-input emby-input-smaller',
        embySelectWrapper: 'emby-select-wrapper',
        embySelectTv: 'emby-select-tv', // highlight on tv layout
        embyCheckboxList: 'checkboxList',
        embyFieldDesc: 'fieldDescription',
        embyTabsMenu: 'headerMiddle headerSection sectionTabs headerMiddle-withSectionTabs',
        embyTabsDiv1: 'tabs-viewmenubar tabs-viewmenubar-backgroundcontainer focusable scrollX hiddenScrollX smoothScrollX scrollFrameX emby-tabs',
        embyTabsDiv2: 'tabs-viewmenubar-slider emby-tabs-slider padded-left padded-right nohoverfocus scrollSliderX',
        embyTabsButton: 'emby-button secondaryText emby-tab-button main-tab-button',
        embyButtons: {
            basic: 'raised emby-button',
            submit: 'button-submit',
            help: 'button-help',
            link: 'button-link',
            iconButton: 'flex-shrink-zero paper-icon-button-light',
        },
    };
    const styles = {
        // 更改 checkboxList 垂直排列为横向自动
        embyCheckboxList: 'display: flex;flex-wrap: wrap;',
        // 容器内元素垂直排列,水平居中
        embySliderList: 'display: flex;flex-direction: column;justify-content: center;align-items: center;',
        // 容器内元素横向并排,垂直居中
        embySlider: 'display: flex; align-items: center; margin-bottom: 0.3em;',
        embySliderLabel: 'width: 4em; margin-left: 1em;',
        rightLayout: 'position: fixed; right: 0; width: 40%; min-width: auto; min-height: auto; max-width: 100%; max-height: 100%;',
        colors: {
            info: 0xffffff,  // 白色
            success: 0x00ff00,  // 绿色
            warn: 0xffff00,  // 黄色
            error: 0xff0000,  // 红色
            highlight: 'rgba(115, 160, 255, 0.3)', // 尽量接近浏览器控制台选定元素的淡蓝色背景色
            switchActiveColor: '#52b54b',
        },
        fontStyles: [
            { id: 'normal', name: '正常' },
            { id: 'italic', name: '原生斜体' },
            { id: 'oblique', name: '形变斜体' },
        ],
    };
    function objectEntries(obj) {
        if (obj && typeof obj === 'object') {
            return Object.keys(obj).map(key => [key, obj[key]]);
        }
        return [];
    }
    const OS = {
        isAndroid: () => /android/i.test(navigator.userAgent),
        isIOS: () => /iPad|iPhone|iPod/i.test(navigator.userAgent),
        isMacOS: () => /Macintosh|MacIntel/i.test(navigator.userAgent),
        isApple: () => OS.isMacOS() || OS.isIOS(),
        isWindows: () => /compatible|Windows/i.test(navigator.userAgent),
        isMobile: () => OS.isAndroid() || OS.isIOS(),
        isUbuntu: () => /Ubuntu/i.test(navigator.userAgent),
        isAndroidEmbyNoisyX: () => OS.isAndroid() && ApiClient.appVersion().includes('-'),
        isEmbyNoisyX: () => ApiClient.appVersion().includes('-'),
        isEmbyTheater: () => ApiClient.appName() === 'Emby Theater',
        isEmbyUWP: () => ApiClient.appName() === 'Emby Windows',
        isOthers: () => objectEntries(OS).filter(([key, val]) => key !== 'isOthers').every(([key, val]) => !val()),
    };
    const emojiRegex = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E6}-\u{1F1FF}]/gu;

    // ------ 程序内部使用,请勿更改 end ------

    // ------ require start ------
    let skipInnerModule = false;
    try {
        throw new Error();
    } catch(e) {
        skipInnerModule = e.stack && e.stack.includes('CustomCssJS');
        // console.log('ignore this not error, callee:', e);
    }
    if (!skipInnerModule) {
        // 这里内置依赖是工作在浏览器油猴和服务端 index.html 环境下, requireDanmakuPath 是特殊环境 CustomCssJS 下网络加载使用
        /* https://cdn.jsdelivr.net/npm/danmaku@2.0.8/dist/danmaku.min.js */
        /* eslint-disable */
        // prettier-ignore
        !function(t,e){"object"==typeof exports&&"undefined"!=typeof module?module.exports=e():"function"==typeof define&&define.amd?define(e):(t="undefined"!=typeof globalThis?globalThis:t||self).Danmaku=e()}(this,(function(){"use strict";var t=function(){if("undefined"==typeof document)return"transform";for(var t=["oTransform","msTransform","mozTransform","webkitTransform","transform"],e=document.createElement("div").style,i=0;i<t.length;i++)if(t[i]in e)return t[i];return"transform"}();function e(t){var e=document.createElement("div");if(e.style.cssText="position:absolute;","function"==typeof t.render){var i=t.render();if(i instanceof HTMLElement)return e.appendChild(i),e}if(e.textContent=t.text,t.style)for(var n in t.style)e.style[n]=t.style[n];return e}var i={name:"dom",init:function(){var t=document.createElement("div");return t.style.cssText="overflow:hidden;white-space:nowrap;transform:translateZ(0);",t},clear:function(t){for(var e=t.lastChild;e;)t.removeChild(e),e=t.lastChild},resize:function(t,e,i){t.style.width=e+"px",t.style.height=i+"px"},framing:function(){},setup:function(t,i){var n=document.createDocumentFragment(),s=0,r=null;for(s=0;s<i.length;s++)(r=i[s]).node=r.node||e(r),n.appendChild(r.node);for(i.length&&t.appendChild(n),s=0;s<i.length;s++)(r=i[s]).width=r.width||r.node.offsetWidth,r.height=r.height||r.node.offsetHeight},render:function(e,i){i.node.style[t]="translate("+i.x+"px,"+i.y+"px)"},remove:function(t,e){t.removeChild(e.node),this.media||(e.node=null)}},n="undefined"!=typeof window&&window.devicePixelRatio||1,s=Object.create(null);function r(t,e){if("function"==typeof t.render){var i=t.render();if(i instanceof HTMLCanvasElement)return t.width=i.width,t.height=i.height,i}var r=document.createElement("canvas"),h=r.getContext("2d"),o=t.style||{};o.font=o.font||"10px sans-serif",o.textBaseline=o.textBaseline||"bottom";var a=1*o.lineWidth;for(var d in a=a>0&&a!==1/0?Math.ceil(a):1*!!o.strokeStyle,h.font=o.font,t.width=t.width||Math.max(1,Math.ceil(h.measureText(t.text).width)+2*a),t.height=t.height||Math.ceil(function(t,e){if(s[t])return s[t];var i=12,n=t.match(/(\d+(?:\.\d+)?)(px|%|em|rem)(?:\s*\/\s*(\d+(?:\.\d+)?)(px|%|em|rem)?)?/);if(n){var r=1*n[1]||10,h=n[2],o=1*n[3]||1.2,a=n[4];"%"===h&&(r*=e.container/100),"em"===h&&(r*=e.container),"rem"===h&&(r*=e.root),"px"===a&&(i=o),"%"===a&&(i=r*o/100),"em"===a&&(i=r*o),"rem"===a&&(i=e.root*o),void 0===a&&(i=r*o)}return s[t]=i,i}(o.font,e))+2*a,r.width=t.width*n,r.height=t.height*n,h.scale(n,n),o)h[d]=o[d];var u=0;switch(o.textBaseline){case"top":case"hanging":u=a;break;case"middle":u=t.height>>1;break;default:u=t.height-a}return o.strokeStyle&&h.strokeText(t.text,a,u),h.fillText(t.text,a,u),r}function h(t){return 1*window.getComputedStyle(t,null).getPropertyValue("font-size").match(/(.+)px/)[1]}var o={name:"canvas",init:function(t){var e=document.createElement("canvas");return e.context=e.getContext("2d"),e._fontSize={root:h(document.getElementsByTagName("html")[0]),container:h(t)},e},clear:function(t,e){t.context.clearRect(0,0,t.width,t.height);for(var i=0;i<e.length;i++)e[i].canvas=null},resize:function(t,e,i){t.width=e*n,t.height=i*n,t.style.width=e+"px",t.style.height=i+"px"},framing:function(t){t.context.clearRect(0,0,t.width,t.height)},setup:function(t,e){for(var i=0;i<e.length;i++){var n=e[i];n.canvas=r(n,t._fontSize)}},render:function(t,e){t.context.drawImage(e.canvas,e.x*n,e.y*n)},remove:function(t,e){e.canvas=null}},a=("undefined"!=typeof window&&(window.requestAnimationFrame||window.mozRequestAnimationFrame||window.webkitRequestAnimationFrame)||function(t){return setTimeout(t,50/3)}).bind(window),d=("undefined"!=typeof window&&(window.cancelAnimationFrame||window.mozCancelAnimationFrame||window.webkitCancelAnimationFrame)||clearTimeout).bind(window);function u(t,e,i){for(var n=0,s=0,r=t.length;s<r-1;)i>=t[n=s+r>>1][e]?s=n:r=n;return t[s]&&i<t[s][e]?s:r}function m(t){return/^(ltr|top|bottom)$/i.test(t)?t.toLowerCase():"rtl"}function c(){var t=9007199254740991;return[{range:0,time:-t,width:t,height:0},{range:t,time:t,width:0,height:0}]}function l(t){t.ltr=c(),t.rtl=c(),t.top=c(),t.bottom=c()}function f(){return void 0!==window.performance&&window.performance.now?window.performance.now():Date.now()}function p(t){var e=this,i=this.media?this.media.currentTime:f()/1e3,n=this.media?this.media.playbackRate:1;function s(t,s){if("top"===s.mode||"bottom"===s.mode)return i-t.time<e._.duration;var r=(e._.width+t.width)*(i-t.time)*n/e._.duration;if(t.width>r)return!0;var h=e._.duration+t.time-i,o=e._.width+s.width,a=e.media?s.time:s._utc,d=o*(i-a)*n/e._.duration,u=e._.width-d;return h>e._.duration*u/(e._.width+s.width)}for(var r=this._.space[t.mode],h=0,o=0,a=1;a<r.length;a++){var d=r[a],u=t.height;if("top"!==t.mode&&"bottom"!==t.mode||(u+=d.height),d.range-d.height-r[h].range>=u){o=a;break}s(d,t)&&(h=a)}var m=r[h].range,c={range:m+t.height,time:this.media?t.time:t._utc,width:t.width,height:t.height};return r.splice(h+1,o-h-1,c),"bottom"===t.mode?this._.height-t.height-m%this._.height:m%(this._.height-t.height)}function g(){if(!this._.visible||!this._.paused)return this;if(this._.paused=!1,this.media)for(var t=0;t<this._.runningList.length;t++){var e=this._.runningList[t];e._utc=f()/1e3-(this.media.currentTime-e.time)}var i=this,n=function(t,e,i,n){return function(s){t(this._.stage);var r=(s||f())/1e3,h=this.media?this.media.currentTime:r,o=this.media?this.media.playbackRate:1,a=null,d=0,u=0;for(u=this._.runningList.length-1;u>=0;u--)a=this._.runningList[u],h-(d=this.media?a.time:a._utc)>this._.duration&&(n(this._.stage,a),this._.runningList.splice(u,1));for(var m=[];this._.position<this.comments.length&&(a=this.comments[this._.position],!((d=this.media?a.time:a._utc)>=h));)h-d>this._.duration||(this.media&&(a._utc=r-(this.media.currentTime-a.time)),m.push(a)),++this._.position;for(e(this._.stage,m),u=0;u<m.length;u++)(a=m[u]).y=p.call(this,a),this._.runningList.push(a);for(u=0;u<this._.runningList.length;u++){a=this._.runningList[u];var c=(this._.width+a.width)*(r-a._utc)*o/this._.duration;"ltr"===a.mode&&(a.x=c-a.width),"rtl"===a.mode&&(a.x=this._.width-c),"top"!==a.mode&&"bottom"!==a.mode||(a.x=this._.width-a.width>>1),i(this._.stage,a)}}}(this._.engine.framing.bind(this),this._.engine.setup.bind(this),this._.engine.render.bind(this),this._.engine.remove.bind(this));return this._.requestID=a((function t(e){n.call(i,e),i._.requestID=a(t)})),this}function _(){return!this._.visible||this._.paused||(this._.paused=!0,d(this._.requestID),this._.requestID=0),this}function v(){if(!this.media)return this;this.clear(),l(this._.space);var t=u(this.comments,"time",this.media.currentTime);return this._.position=Math.max(0,t-1),this}function w(t){t.play=g.bind(this),t.pause=_.bind(this),t.seeking=v.bind(this),this.media.addEventListener("play",t.play),this.media.addEventListener("pause",t.pause),this.media.addEventListener("playing",t.play),this.media.addEventListener("waiting",t.pause),this.media.addEventListener("seeking",t.seeking)}function y(t){this.media.removeEventListener("play",t.play),this.media.removeEventListener("pause",t.pause),this.media.removeEventListener("playing",t.play),this.media.removeEventListener("waiting",t.pause),this.media.removeEventListener("seeking",t.seeking),t.play=null,t.pause=null,t.seeking=null}function x(t){this._={},this.container=t.container||document.createElement("div"),this.media=t.media,this._.visible=!0,this.engine=(t.engine||"DOM").toLowerCase(),this._.engine="canvas"===this.engine?o:i,this._.requestID=0,this._.speed=Math.max(0,t.speed)||144,this._.duration=4,this.comments=t.comments||[],this.comments.sort((function(t,e){return t.time-e.time}));for(var e=0;e<this.comments.length;e++)this.comments[e].mode=m(this.comments[e].mode);return this._.runningList=[],this._.position=0,this._.paused=!0,this.media&&(this._.listener={},w.call(this,this._.listener)),this._.stage=this._.engine.init(this.container),this._.stage.style.cssText+="position:relative;pointer-events:none;",this.resize(),this.container.appendChild(this._.stage),this._.space={},l(this._.space),this.media&&this.media.paused||(v.call(this),g.call(this)),this}function b(){if(!this.container)return this;for(var t in _.call(this),this.clear(),this.container.removeChild(this._.stage),this.media&&y.call(this,this._.listener),this)Object.prototype.hasOwnProperty.call(this,t)&&(this[t]=null);return this}var L=["mode","time","text","render","style"];function T(t){if(!t||"[object Object]"!==Object.prototype.toString.call(t))return this;for(var e={},i=0;i<L.length;i++)void 0!==t[L[i]]&&(e[L[i]]=t[L[i]]);if(e.text=(e.text||"").toString(),e.mode=m(e.mode),e._utc=f()/1e3,this.media){var n=0;void 0===e.time?(e.time=this.media.currentTime,n=this._.position):(n=u(this.comments,"time",e.time))<this._.position&&(this._.position+=1),this.comments.splice(n,0,e)}else this.comments.push(e);return this}function E(){return this._.visible?this:(this._.visible=!0,this.media&&this.media.paused||(v.call(this),g.call(this)),this)}function k(){return this._.visible?(_.call(this),this.clear(),this._.visible=!1,this):this}function C(){return this._.engine.clear(this._.stage,this._.runningList),this._.runningList=[],this}function z(){return this._.width=this.container.offsetWidth,this._.height=this.container.offsetHeight,this._.engine.resize(this._.stage,this._.width,this._.height),this._.duration=this._.width/this._.speed,this}var D={get:function(){return this._.speed},set:function(t){return"number"!=typeof t||isNaN(t)||!isFinite(t)||t<=0?this._.speed:(this._.speed=t,this._.width&&(this._.duration=this._.width/t),t)}};function M(t){t&&x.call(this,t)}return M.prototype.destroy=function(){return b.call(this)},M.prototype.emit=function(t){return T.call(this,t)},M.prototype.show=function(){return E.call(this)},M.prototype.hide=function(){return k.call(this)},M.prototype.clear=function(){return C.call(this)},M.prototype.resize=function(){return z.call(this)},Object.defineProperty(M.prototype,"speed",D),M}));
        /* eslint-enable */
    } else {
        window.Danmaku || Emby.importModule(requireDanmakuPath).then(f => {
            console.log(f);
            window.Danmaku = f;
        }).catch(error => {
            console.error(`fail Emby.importModule error:`, error);
        });
    }
    // ------ require end ------

    // 浏览器端增量 MD5。Web Crypto 不支持 MD5，因此不能用 subtle.digest 替代。
    // 弹弹 play 的文件特征码是视频前 16 MiB 的 MD5。
    const md5Shift = [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
        5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
        4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
        6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
    ];
    const md5Table = Array.from({ length: 64 }, (_, i) =>
        Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) | 0
    );

    function md5RotateLeft(value, amount) {
        return (value << amount) | (value >>> (32 - amount));
    }

    function md5HexByte(value) {
        return value.toString(16).padStart(2, '0');
    }

    var SparkMD5 = {
        ArrayBuffer: function() {
            this.reset();
        },
    };

    SparkMD5.ArrayBuffer.prototype.reset = function() {
        this._state = new Int32Array([
            0x67452301,
            0xefcdab89 | 0,
            0x98badcfe | 0,
            0x10325476,
        ]);
        this._tail = new Uint8Array(0);
        this._length = 0;
        return this;
    };

    SparkMD5.ArrayBuffer.prototype._processBlock = function(bytes, offset) {
        const words = new Int32Array(16);
        for (let i = 0; i < 16; i++) {
            const pos = offset + i * 4;
            words[i] = bytes[pos]
                | (bytes[pos + 1] << 8)
                | (bytes[pos + 2] << 16)
                | (bytes[pos + 3] << 24);
        }

        let a = this._state[0];
        let b = this._state[1];
        let c = this._state[2];
        let d = this._state[3];

        for (let i = 0; i < 64; i++) {
            let f;
            let wordIndex;
            if (i < 16) {
                f = (b & c) | (~b & d);
                wordIndex = i;
            } else if (i < 32) {
                f = (d & b) | (~d & c);
                wordIndex = (5 * i + 1) % 16;
            } else if (i < 48) {
                f = b ^ c ^ d;
                wordIndex = (3 * i + 5) % 16;
            } else {
                f = c ^ (b | ~d);
                wordIndex = (7 * i) % 16;
            }
            const previousD = d;
            d = c;
            c = b;
            const sum = (a + f + md5Table[i] + words[wordIndex]) | 0;
            b = (b + md5RotateLeft(sum, md5Shift[i])) | 0;
            a = previousD;
        }

        this._state[0] = (this._state[0] + a) | 0;
        this._state[1] = (this._state[1] + b) | 0;
        this._state[2] = (this._state[2] + c) | 0;
        this._state[3] = (this._state[3] + d) | 0;
    };

    SparkMD5.ArrayBuffer.prototype.append = function(arrayBuffer) {
        const input = arrayBuffer instanceof Uint8Array
            ? arrayBuffer
            : new Uint8Array(arrayBuffer);
        this._length += input.byteLength;

        const bytes = new Uint8Array(this._tail.byteLength + input.byteLength);
        bytes.set(this._tail, 0);
        bytes.set(input, this._tail.byteLength);

        let offset = 0;
        while (offset + 64 <= bytes.byteLength) {
            this._processBlock(bytes, offset);
            offset += 64;
        }
        this._tail = new Uint8Array(bytes.subarray(offset));
        return this;
    };

    SparkMD5.ArrayBuffer.prototype.end = function() {
        const tailLength = this._tail.byteLength;
        const zeroPadding = tailLength < 56 ? 56 - tailLength : 120 - tailLength;
        const finalBytes = new Uint8Array(tailLength + zeroPadding + 8);
        finalBytes.set(this._tail, 0);
        finalBytes[tailLength] = 0x80;

        const bitLengthLow = (this._length * 8) >>> 0;
        const bitLengthHigh = Math.floor(this._length / 0x20000000) >>> 0;
        const lengthOffset = finalBytes.byteLength - 8;
        for (let i = 0; i < 4; i++) {
            finalBytes[lengthOffset + i] = (bitLengthLow >>> (8 * i)) & 0xff;
            finalBytes[lengthOffset + 4 + i] = (bitLengthHigh >>> (8 * i)) & 0xff;
        }
        for (let offset = 0; offset < finalBytes.byteLength; offset += 64) {
            this._processBlock(finalBytes, offset);
        }

        let digest = '';
        for (let i = 0; i < 4; i++) {
            const word = this._state[i];
            digest += md5HexByte(word & 0xff)
                + md5HexByte((word >>> 8) & 0xff)
                + md5HexByte((word >>> 16) & 0xff)
                + md5HexByte((word >>> 24) & 0xff);
        }
        this.reset();
        return digest;
    };

    class EDE {
        constructor() {
            this.chConvert = lsGetItem(lsKeys.chConvert.id);
            this.danmaku = null;
            this.episode_info = null;
            this.ob = null;
            this.loading = false;
            this.danmuCache = {}; // 只包含 comment 未解析
            this.commentsParsed = []; // 包含 comment 和 extComment 解析后全量
            this.extCommentCache = {}; // 只包含 extComment 未解析
            this.destroyIntervalIds = [];
            this.searchDanmakuOpts = {}; // 手动搜索变量
            this.appLogAspect = null; // 应用日志切面
            this.bangumiInfo = {};
            this.itemId = '';
            this.tempLsValues = {}; // 临时存储的由程序更改后的 ls 值
            this.loadGeneration = 0;
            this.loadController = null;
            this.activeLoadItemId = '';
            this.boundPlayer = null;
            this.playbackEvents = null;
            this.playbackManager = null;
            this.playbackStartGeneration = 0;
            this.playbackStartTimeoutId = null;
            this.h5VideoAdapter = null;
            this.nativeMediaObserver = null;
            this.nativeMediaMonitorIntervalId = null;
            this.nativeMediaMonitorTimeoutId = null;
            this.nativeMediaMonitorGeneration = 0;
            this.waiterCancels = [];
            this.headerClockIntervalId = null;
            this.uiInitPromise = null;
            this.listenerRetryTimeoutId = null;
            this.listenerGeneration = 0;
            this.dialogOpening = false;
            this.dialogRoot = null;
            this.dialogContainer = null;
            this.dialogGeneration = 0;
            this.dialogLogUnsubscribe = null;
            this.searchGeneration = 0;
            this.searchController = null;
            this.searchDialogContainer = null;
            this.styledMedia = null;
            this.originalMediaPosition = '';
        }
    }

    class AppLogAspect {
        constructor() {
            this.initialized = false;
            this.originalError = console.error;
            this.originalWarn = console.warn;
            this.originalLog = console.log;
            this.originalOnerror = null;
            this.value = '';
            this.listeners = [];
            this.lineCount = 0;
            this.maxLength = 200000;
            this.ERROR = { text: 'ERROR', emoji: '❗️' };
            this.WARN = { text: 'WARN', emoji: '⚠️' };
            this.INFO = { text: 'INFO', emoji: '❕' };
        }
        init() {
            if (this.initialized) { return this; }
            console.error = (...args) => {
                this.originalError.apply(console, args);
                this.append(this.ERROR, args);
            };
            console.warn = (...args) => {
                this.originalWarn.apply(console, args);
                this.append(this.WARN, args);
            };
            console.log = (...args) => {
                this.originalLog.apply(console, args);
                this.append(this.INFO, args);
            };
            this.originalOnerror = window.onerror;
            window.onerror = (...args) => {
                console.error(args);
                if (typeof this.originalOnerror === 'function') {
                    this.originalOnerror(...args);
                }
            };
            this.initialized = true;
            return this;
        }
        destroy(clearValue = true) {
            if (this.initialized) {
                console.error = this.originalError;
                console.warn = this.originalWarn;
                console.log = this.originalLog;
                window.onerror = this.originalOnerror;
                if (clearValue) {
                    this.value = '';
                    this.lineCount = 0;
                }
                this.listeners = [];
                this.initialized = false;
            }
            return this;
        }
        format(level, args) {
            const emoji = level.emoji ? `[${level.emoji}] ` : '';
            return `[${new Date(Date.now()).toLocaleString()}] [${level.text}] ${emoji}: `
                + args.map(arg => this.formatValue(arg))
                .join(' ') + '\n';
        }
        formatValue(arg) {
            if (arg instanceof Error) { return arg.stack || arg.message; }
            if (typeof arg === 'string') { return arg; }
            try {
                const value = JSON.stringify(arg);
                if (value !== undefined) { return value; }
            } catch (error) {
                // 循环引用、BigInt 或自定义 toJSON 异常时降级，日志代理不能反向破坏页面。
            }
            try {
                return String(arg);
            } catch (error) {
                return '[无法序列化的日志参数]';
            }
        }
        append(level, args) {
            const entry = this.format(level, args);
            this.value += entry;
            this.lineCount += (entry.match(/\n/g) || []).length;
            if (this.value.length > this.maxLength) {
                const trimFrom = this.value.length - this.maxLength;
                const nextLine = this.value.indexOf('\n', trimFrom);
                this.value = this.value.slice(nextLine >= 0 ? nextLine + 1 : trimFrom);
                this.lineCount = (this.value.match(/\n/g) || []).length;
            }
            this.notifyListeners();
        }
        on(valueChangedCallback) {
            if (valueChangedCallback.toString().includes('console.log')
                || valueChangedCallback.toString().includes('console.error')) {
                throw new Error('The callback function must not contain console.log or console.error to avoid infinite loops.');
            }
            const listener = () => valueChangedCallback(this.value, this.lineCount);
            this.listeners.push(listener);
            return () => {
                const index = this.listeners.indexOf(listener);
                if (index >= 0) { this.listeners.splice(index, 1); }
            };
        }
        notifyListeners() { this.listeners.slice().forEach(listener => listener()); }
        clearValue() { this.value = ''; this.lineCount = 0; this.notifyListeners(); }
    }

    function isListenerTokenCurrent(listenerToken) {
        return !!window.ede && listenerToken === window.ede.listenerGeneration;
    }

    async function initListener(listenerToken) {
        if (!isListenerTokenCurrent(listenerToken)) { return false; }
        const _media = getActiveMedia();
        // 页面未加载
        if (!_media) {
            window.ede.episode_info && (window.ede.episode_info = null);
            return;
        }
        if (!isListenerTokenCurrent(listenerToken)) { return false; }
        console.log('正在初始化Listener');
        refreshEventListener({ 'video-osd-show': onVideoOsdShow });
        refreshEventListener({ 'video-osd-hide': onVideoOsdHide });
        const player = await playbackEventsRefresh(listenerToken);
        if (!isListenerTokenCurrent(listenerToken)) { return false; }
        if (!player) {
            console.warn('播放器尚未就绪,稍后重试Listener初始化');
            return false;
        }
        _media.setAttribute('ede_listening', 'true');
        console.log('Listener初始化完成');
        if (isListenerTokenCurrent(listenerToken) && (OS.isAndroidEmbyNoisyX() || OS.isEmbyUWP())) {
            console.log('检测为特定平台版(安卓小秘版或UWP版),首次播放未触发 playbackstart 事件,手动初始化弹幕环境');
            loadDanmaku(LOAD_TYPE.INIT);
        }
        return true;
    }

    function getCurrentPlaybackItemId() {
        const playbackManager = window.ede && window.ede.playbackManager;
        if (!playbackManager || typeof playbackManager.currentItem !== 'function') { return ''; }
        try {
            const item = playbackManager.currentItem();
            return item && item.Id ? item.Id : '';
        } catch (error) {
            console.warn('读取播放器当前项目失败:', error);
            return '';
        }
    }

    function cancelPlaybackStartConfirmation() {
        const ede = window.ede;
        if (!ede) { return -1; }
        if (ede.playbackStartTimeoutId) {
            clearTimeout(ede.playbackStartTimeoutId);
            ede.playbackStartTimeoutId = null;
        }
        return ++ede.playbackStartGeneration;
    }

    function activatePlaybackItem(itemId, eventType, confirmationGeneration) {
        const ede = window.ede;
        if (!ede || !itemId || (confirmationGeneration !== undefined
            && confirmationGeneration !== ede.playbackStartGeneration)
        ) { return; }
        const previousItemId = ede.activeLoadItemId || ede.itemId;
        if (previousItemId && previousItemId !== itemId && ede.dialogContainer) {
            const dialogRoot = ede.dialogRoot;
            const dialogContainer = ede.dialogContainer;
            const dialogGeneration = ede.dialogGeneration;
            if (dialogRoot) { closeEmbyDialog(dialogRoot); }
            cleanupDialogState(dialogContainer, dialogGeneration);
        }
        ede.playbackStartTimeoutId = null;
        console.log(eventType);
        ede.itemId = itemId;
        ede.activeLoadItemId = itemId;
        loadDanmaku(LOAD_TYPE.INIT, itemId);
    }

    function preparePendingPlaybackItem(itemId) {
        const ede = window.ede;
        const activeItemId = ede && (ede.activeLoadItemId || ede.itemId);
        if (!ede || !itemId || !activeItemId || itemId === activeItemId) { return; }
        // currentItem() 在切集时可能暂时仍是上一集。先撤下旧画面，避免确认期间显示错误弹幕。
        cancelActiveLoad();
        destroyDanmakuVisuals(true);
        if (ede.dialogContainer) {
            const dialogRoot = ede.dialogRoot;
            const dialogContainer = ede.dialogContainer;
            const dialogGeneration = ede.dialogGeneration;
            if (dialogRoot) { closeEmbyDialog(dialogRoot); }
            cleanupDialogState(dialogContainer, dialogGeneration);
        }
    }

    function confirmPlaybackStartItem(eventItemId, eventType, confirmationGeneration, attempt = 0) {
        const ede = window.ede;
        if (!ede || confirmationGeneration !== ede.playbackStartGeneration) { return; }
        const currentItemId = getCurrentPlaybackItemId();
        if (currentItemId === eventItemId) {
            activatePlaybackItem(eventItemId, eventType, confirmationGeneration);
            return;
        }
        if (attempt >= 7) {
            // 某些 Emby 客户端更新 currentItem() 很慢，不能因此永久丢弃权威的 playbackstart。
            console.warn(`播放器项目确认超时，采用 playbackstart 目标: ${eventItemId}, 当前项目暂为: ${currentItemId || 'unknown'}`);
            activatePlaybackItem(eventItemId, eventType, confirmationGeneration);
            return;
        }
        ede.playbackStartTimeoutId = setTimeout(() => {
            confirmPlaybackStartItem(eventItemId, eventType, confirmationGeneration, attempt + 1);
        }, 100);
    }

    function onPlaybackStart(e, state) {
        const eventItemId = state && state.NowPlayingItem ? state.NowPlayingItem.Id : '';
        const currentItemId = getCurrentPlaybackItemId();
        const confirmationGeneration = cancelPlaybackStartConfirmation();
        if (eventItemId && currentItemId && eventItemId !== currentItemId) {
            console.log(`等待播放器确认 playbackstart: ${eventItemId}, 当前项目暂为: ${currentItemId}`);
            preparePendingPlaybackItem(eventItemId);
            confirmPlaybackStartItem(eventItemId, e.type, confirmationGeneration);
            return;
        }
        const itemId = currentItemId || eventItemId;
        if (!itemId) { return; }
        activatePlaybackItem(itemId, e.type, confirmationGeneration);
    }

    function onPlaybackStop(e, state) {
        const stoppedItemId = state && state.NowPlayingItem ? state.NowPlayingItem.Id : '';
        const currentItemId = getCurrentPlaybackItemId();
        const activeItemId = window.ede && window.ede.activeLoadItemId;
        // 身份校验必须在 Bangumi、时钟、过滤器等任何副作用之前。
        if (!stoppedItemId || (currentItemId && stoppedItemId !== currentItemId)
            || (activeItemId && stoppedItemId !== activeItemId)
        ) {
            console.log(`忽略过期 playbackstop: ${stoppedItemId || 'unknown'}, 当前项目: ${currentItemId || activeItemId || 'unknown'}`);
            return;
        }
        console.log(e.type);
        try {
            onPlaybackStopPct(e, state);
        } catch (error) {
            console.error('播放停止状态处理失败:', error);
        } finally {
            if (lsGetItem(lsKeys.osdHeaderClockEnable.id)) {
                removeHeaderClock();
            }
            danmakuAutoFilterCancel();
        }
        cancelActiveLoad();
        destroyDanmakuVisuals(true);
    }

    function onVideoOsdShow(e) {
        console.log(e.type, e);
        if (lsGetItem(lsKeys.osdLineChartEnable.id)) {
            buildProgressBarChart(20);
        }
        if (lsGetItem(lsKeys.osdHeaderClockEnable.id)) {
            addHeaderClock();
        }
    }

    function onVideoOsdHide(e) {
        console.log(e.type, e);
        if (lsGetItem(lsKeys.osdHeaderClockEnable.id)) {
            removeHeaderClock();
        }
    }

    function initUI() {
        // 已初始化
        if (getById(eleIds.danmakuCtr)) { return Promise.resolve(); }
        if (window.ede.uiInitPromise) { return window.ede.uiInitPromise; }
        console.log('正在初始化UI');

        // ApiClient.isMinServerVersion("4.8.0.00"); 可以精确对比客户端指定版本小于当前版本,但此处暂时不需要
        if (parseFloat(ApiClient.serverVersion()) < 4.8) {
            mediaContainerQueryStr = 'div[data-type="video-osd"]';
            isVersionOld = true;
        }
        if (!mediaContainerQueryStr.includes(notHide)) {
            mediaContainerQueryStr += notHide;
        }

        // 弹幕按钮父容器 div,延时判断,精确 dom query 时播放器 UI 小概率暂未渲染
        const ctrlWrapperQueryStr = `${mediaContainerQueryStr} .videoOsdBottom-maincontrols`;
        const uiInitPromise = waitForElement(ctrlWrapperQueryStr, null, 0, check_interval, 'ui').then((mainControls) => {
            if (getById(eleIds.danmakuCtr)) { return; }
            const commonWrapper = getByClass(classes.videoOsdBottomButtons + notHide, mainControls);
            const topRightWrapper = getByClass(classes.videoOsdBottomButtonsTopRight, mainControls);
            const wrapper = commonWrapper || topRightWrapper || mainControls;
            // 在老客户端上存在右侧按钮,在右侧按钮前添加
            const rightButtons = getByClass(classes.videoOsdBottomButtonsRight, wrapper);
            const menubar = document.createElement('div');
            menubar.id = eleIds.danmakuCtr;
            if (!window.ede.episode_info) {
                menubar.style.opacity = 0.5;
            }
            if (rightButtons) {
                wrapper.insertBefore(menubar, rightButtons);
            } else {
                wrapper.append(menubar);
            }
            mediaBtnOpts.forEach(opt => {
                menubar.appendChild(embyButton(opt, opt.onClick));
            });
            console.log('UI初始化完成');
        }).catch((error) => {
            if (!isAbortError(error)) { console.error('UI初始化失败:', error); }
        }).then(() => {
            if (window.ede && window.ede.uiInitPromise === uiInitPromise) {
                window.ede.uiInitPromise = null;
            }
        });
        window.ede.uiInitPromise = uiInitPromise;
        return uiInitPromise;
    }

    async function getEmbyItemInfo() {
        return require(['playbackManager']).then((items) => items[0].currentItem());
    }

    async function fatchEmbyItemInfo(id) {
        if (!id) { return; }
        return await ApiClient.getItem(ApiClient.getCurrentUserId(), id);
    }

    async function fetchSearchEpisodes(anime, episode, prefix, tmdbId, signal) {
        if (!anime) { throw new Error('anime is required'); }
        const apiPrefix = typeof prefix === 'string' && prefix.trim()
            ? prefix.trim().replace(/\/$/, '')
            : dandanplayApi.prefix.replace(/\/$/, '');
        const params = new URLSearchParams();
        params.set('anime', anime);
        if (episode !== undefined && episode !== null && episode !== '' && episode !== 'movie') {
            params.set('episode', episode);
        }
        if (tmdbId) {
            params.set('tmdbId', tmdbId);
        }
        const url = `${apiPrefix}/search/episodes?${params.toString()}`;
        const searchResult = await fetchJson(url, { signal })
            .catch((error) => {
                if (error && error.name === 'AbortError') { throw error; }
                console.error(`[API请求] search/episodes 查询失败: ${error.message}`);
                return null;
            });
        if (searchResult && !Array.isArray(searchResult.animes)) {
            searchResult.animes = [];
        }
        console.log(`[API请求] search/episodes 查询完成`, searchResult);
        return searchResult;
    }

    async function fetchComment(episodeId, signal, apiPrefix) {
        // 优先使用当前匹配信息中记录的 API 地址
        const prefix = apiPrefix || window.ede.episode_info?.apiPrefix || dandanplayApi.prefix;
        const url = `${prefix}/comment/${episodeId}?withRelated=true&chConvert=${window.ede.chConvert}`;
        return fetchJson(url, { signal })
            .then((data) => {
                console.log('[获取]弹幕成功: ' + data.comments.length);
                return data.comments;
            })
            .catch((error) => {
                if (error && error.name === 'AbortError') { throw error; }
                console.log('[获取]弹幕失败:', error);
                return null;
            });
    }

    async function fetchExtcommentActual(extUrl, comments) {
        if (!extUrl) {
            return null;
        }
        let extComments  = (await fetchJson(dandanplayApi.getExtcomment(extUrl))).comments;
        if (extComments.length === 0) { // 只重试一遍进行弹弹 play 服务器缓存覆盖加载触发
            extComments = (await fetchJson(dandanplayApi.getExtcomment(extUrl))).comments;
        }
        extComments.map(c => c.fromUrl = extUrl);
        const itemId = window.ede.itemId;
        if (!window.ede.extCommentCache[itemId]) {
            window.ede.extCommentCache = { [itemId]: {} };
        }
        if (comments) {
            console.log(`取差集并覆盖: ${extUrl}`);
            extComments = extComments.filter(extC => !comments.some(c => c.cid === extC.cid));
        }
        window.ede.extCommentCache[itemId][extUrl] = extComments;
        return extComments;
    }

    function onPlaybackStopPct(e, state) {
        if (!state.NowPlayingItem) { return console.log('跳过 Web 端自身错误触发的第二次播放停止事件'); }
        console.log(e.type);
        const positionTicks = state.PlayState.PositionTicks;
        const runtimeTicks = state.NowPlayingItem.RunTimeTicks;
        if (!runtimeTicks) { return console.log('无可播放时长,跳过处理'); }
        const pct = parseInt(positionTicks / runtimeTicks * 100);
        console.log(`结束播放百分比: ${pct}%`);
        const bangumiPostPercent = lsGetItem(lsKeys.bangumiPostPercent.id);
        const bangumiToken = lsGetItem(lsKeys.bangumiToken.id);
        if (lsGetItem(lsKeys.bangumiEnable.id) && bangumiToken
            && pct >= bangumiPostPercent && window.ede.episode_info.episodeId
        ) {
            console.log(`大于需提交的设定百分比: ${bangumiPostPercent}%`);
            const { animeTitle, episodeTitle } = window.ede.episode_info;
            const targetName = `${animeTitle} - ${episodeTitle}`;
            putBangumiEpStatus(bangumiToken).then(res => {
                embyToast({ text: `putBangumiEpStatus 成功, 目标: ${targetName}, 结束播放百分比: ${pct}%, 大于需提交的设定百分比: ${bangumiPostPercent}%`});
                console.log(`putBangumiEpStatus 成功, 目标: ${targetName}`);
            }).catch(error => {
                embyToast({ text: `putBangumiEpStatus 失败, 目标: ${targetName}, ${error.message}` });
                console.error(`putBangumiEpStatus 失败, 目标: ${targetName}`, error);
            });
        }
    }

    async function getEpisodeBangumiRel() {
        const episode_info = window.ede.episode_info;
        const _bangumi_key = lsLocalKeys.bangumiEpInfoPrefix + episode_info.episodeId;
        let bangumiInfoLs = localStorage.getItem(_bangumi_key);
        if (bangumiInfoLs) {
            bangumiInfoLs = JSON.parse(bangumiInfoLs);
        }
        let bangumiEpsRes = bangumiInfoLs ? bangumiInfoLs.bangumiEpsRes : null;
        let subjectId = bangumiInfoLs ? bangumiInfoLs.subjectId : null;
        let bangumiUrl = bangumiInfoLs ? bangumiInfoLs.bangumiUrl : null;
        const animeId = episode_info.animeId;
        if (!subjectId) {
            if (!animeId) { throw new Error('未获取到 animeId'); }
            const danDanPlayBangumiRes = await fetchJson(dandanplayApi.getBangumi(animeId));
            episode_info.bgmEpisodeIndex = offsetBgmEpisodeIndex(episode_info.bgmEpisodeIndex, danDanPlayBangumiRes.bangumi);
            bangumiUrl = danDanPlayBangumiRes.bangumi.bangumiUrl;
            if (!bangumiUrl) { throw new Error('未请求到 bangumiUrl'); }
            subjectId = parseInt(bangumiUrl.match(/\/(\d+)$/)[1]);
        }
        const episodeIndex = episode_info ? episode_info.episodeIndex : null;
        const bgmEpisodeIndex = episode_info ? episode_info.bgmEpisodeIndex : null;
        const bangumiInfo = { animeId, bangumiUrl, subjectId, episodeIndex, bgmEpisodeIndex, bangumiEpsRes, _bangumi_key };
        window.ede.bangumiInfo = bangumiInfo;
        localStorage.setItem(bangumiInfo._bangumi_key, JSON.stringify(bangumiInfo));
        return bangumiInfo;
    }

    function offsetBgmEpisodeIndex(currentBgmEpisodeIndex, danDanPlayBangumi) {
        if (!danDanPlayBangumi) {
            return currentBgmEpisodeIndex;
        }
        let bangumiEp = danDanPlayBangumi.episodes[currentBgmEpisodeIndex];
        if (!bangumiEp) {
            console.log(`未匹配到 danDanPlayBangumi 番剧集数,剧集不为第一季,尝试切换接口数据匹配返回修正后的 bgmEpisodeIndex`);
            return danDanPlayBangumi.episodes.findIndex(ep => ep.episodeNumber == currentBgmEpisodeIndex + 1);
        } else {
            return currentBgmEpisodeIndex;
        }
    }

    async function putBangumiEpStatus(token) {
        const bangumiInfo = await getEpisodeBangumiRel();
        const { subjectId, bgmEpisodeIndex, } = bangumiInfo;
        const episodeIndex = bgmEpisodeIndex ? bgmEpisodeIndex : bangumiInfo.episodeIndex;
        console.log('准备校验 Bangumi 条目收藏状态是否为看过');
        let bangumiMe = localStorage.getItem(lsLocalKeys.bangumiMe);
        if (bangumiMe) {
            bangumiMe = JSON.parse(bangumiMe);
        } else {
            bangumiMe = await fetchBangumiApiGetMe(token);
        }
        let msg = '';
        let bangumiUserColl = null;
        try {
            bangumiUserColl = await fetchJson(bangumiApi.getUserCollection(bangumiMe.username, subjectId), { token });
        } catch (error) {
            console.warn('Bangumi 条目未收藏');
        }
        if (bangumiUserColl && bangumiUserColl.type === 2) { // 看过状态
            msg = 'Bangumi 条目已为看过状态,跳过更新';
            console.log(msg, bangumiUserColl);
            throw new Error(msg);
        }
        console.log('准备修改 Bangumi 条目收藏状态为在看, 如果不存在则创建, 如果存在则修改');
        let body = { type: 3 }; // 在看状态
        await fetchJson(bangumiApi.postUserCollection(subjectId), { token, body });
        if (!bangumiInfo.bangumiEpsRes) {
            const fetchUrl = bangumiApi.getUserSubjectEpisodeCollection(subjectId);
            const bangumiEpsRes = await fetchJson(fetchUrl, { token });
            bangumiInfo.bangumiEpsRes = bangumiEpsRes;
            const bangumiEpColl = bangumiEpsRes.data[episodeIndex];
            if (!bangumiEpColl) { throw new Error('未匹配到 bangumiEpColl'); }
            // bangumiInfo.episodeIndex = episodeIndex;
        }
        const bangumiEpColl = bangumiInfo.bangumiEpsRes.data[episodeIndex];
        const bangumiEp = bangumiEpColl.episode;
        if (bangumiEpColl.type === 2) {
            msg = 'Bangumi 章节收藏已是看过状态,跳过更新';
            console.log(msg, bangumiEp);
            throw new Error(msg);
        }
        console.log('准备更新 Bangumi 章节收藏状态, 详情: ', bangumiEp);
        body.type = 2; // 看过状态
        await fetchJson(bangumiApi.putUserEpisodeCollection(bangumiEp.id), { token, body, method: 'PUT' });
        bangumiEp.type = body.type;
        console.log(`成功更新 Bangumi 章节收藏状态, 在看 => 看过, 详情: `, bangumiEp);
        window.ede.bangumiInfo = bangumiInfo;
        localStorage.setItem(bangumiInfo._bangumi_key, JSON.stringify(bangumiInfo));
        return bangumiInfo;
    }

    async function fetchJson(url, opts = {}) {
        const { token, headers, body } = opts;
        // 只使用调用者显式传入的 signal；设置页搜索、Bangumi 更新等请求
        // 不应被当前播放项切换时的 loadController 误取消。
        const signal = opts.signal;
        let { method = 'GET' } = opts;
        if (method === 'GET' && body) {
            method = 'POST';
        }
        const requestHeaders = {
            'Accept-Encoding': 'gzip',
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'User-Agent': navigator.userAgent,
        };
        if (token) {
            requestHeaders.Authorization = `Bearer ${token}`;
        }
        if (headers) {
            Object.assign(requestHeaders, headers);
        }
        const requestBody = body ? JSON.stringify(body) : null;
        try {
            const response = await fetch(url, {
                method: method,
                headers: requestHeaders,
                body: requestBody,
                signal: signal,
            });
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }
            const responseText = await response.text();
            if (responseText.length > 0) {
                try {
                    return JSON.parse(responseText);
                } catch (parseError) {
                    console.warn('responseText not is JSON:', parseError);
                }
            }
            return { success: true };
        } catch (error) {
            throw error;
        }
    }

    async function getMapByEmbyItemInfo(expectedItemId) {
        let item = await getEmbyItemInfo();
        // playbackstart 可能早于 playbackManager.currentItem() 切换完成。加载链已经
        // 知道目标 ItemId 时直接读取目标项目，避免先为上一集做完整哈希/匹配再丢弃。
        if (expectedItemId && (!item || item.Id !== expectedItemId)) {
            item = await fatchEmbyItemInfo(expectedItemId);
        }
        if (!item) {
            // this only working on quickDebug
            item = await fatchEmbyItemInfo(expectedItemId || window.ede.itemId);
        }
        if (!item) { return null; } // getEmbyItemInfo from playbackManager null, will next called
        if (!['Episode', 'Movie'].includes(item.Type)) {
            return console.error('不支持的类型');
        }
        let _id;
        let animeName;
        let episodeName;
        let animeId = -1;
        let episode;
        const seriesName = item.SeriesName;
        const seasonNumber = item.ParentIndexNumber;
        const episodeNumber = item.IndexNumber;
        if (item.Type == 'Episode') {
            _id = item.SeasonId;
            episode = episodeNumber;
            if (seasonNumber !== undefined && episodeNumber !== undefined) {
                episodeName = `${seriesName} S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`;
            } else {
                episodeName = seriesName + (seasonNumber && seasonNumber !== 1 ? ` ${seasonNumber}` : '');
            }
            animeName = seriesName;
            if (seasonNumber !== undefined && seasonNumber !== null && seasonNumber != 1) {
                animeName += ' ' + seasonNumber;
            }
        } else {
            _id = item.Id;
            animeName = item.Name;
            episode = 'movie';
        }
        let _id_key = lsLocalKeys.animePrefix + _id;
        let _season_key = lsLocalKeys.animeSeasonPrefix + _id;
        let _episode_key = lsLocalKeys.animeEpisodePrefix + _id + '_' + episode;
        if (window.localStorage.getItem(_id_key)) {
            animeId = window.localStorage.getItem(_id_key);
        }

        // 检查是否需要重新获取完整的item信息
        if (!item.MediaSources || item.MediaSources.length === 0) {
            console.log(`[Stream] MediaSources为空，通过API重新获取完整信息...`);
            try {
                const fullItem = await fatchEmbyItemInfo(item.Id);
                if (fullItem && fullItem.MediaSources && fullItem.MediaSources.length > 0) {
                    item = fullItem;
                    console.log(`[Stream] 重新获取成功，MediaSources数量: ${item.MediaSources.length}`);
                } else {
                    console.warn(`[Stream] 重新获取失败或仍无MediaSources`);
                }
            } catch (error) {
                console.error(`[Stream] 重新获取item信息失败:`, error);
            }
        }

        const mediaSource = item.MediaSources && item.MediaSources[0];
        console.log(`[Stream] 最终MediaSources数量: ${item.MediaSources ? item.MediaSources.length : 0}`);

        const seriesOrMovieId = item.SeriesId || item.Id;
        let seriesOrMovieInfo = item;
        if (seriesOrMovieId !== item.Id) {
            try {
                seriesOrMovieInfo = await fatchEmbyItemInfo(seriesOrMovieId) || item;
            } catch (error) {
                console.warn('[自动匹配] 获取父级 Series 元数据失败:', error);
            }
        }
        const animeOriginalTitle = seriesOrMovieInfo.OriginalTitle || '';
        const providerIds = seriesOrMovieInfo.ProviderIds || item.ProviderIds || {};

        const mediaPath = (mediaSource && mediaSource.Path) || item.Path || '';
        const mediaBaseName = mediaPath ? mediaPath.split(/[\\/]/).pop() : '';
        const fileName = mediaBaseName || episodeName || item.Name || animeName;
        const titleVariants = [];
        const addTitleVariant = (value) => {
            if (value && !titleVariants.includes(value)) {
                titleVariants.push(value);
            }
        };
        addTitleVariant(episodeName);
        addTitleVariant(animeName);
        addTitleVariant(seriesName || item.Name);
        addTitleVariant(animeOriginalTitle);
        if (item.Type === 'Episode' && seriesName && seasonNumber !== undefined && episodeNumber !== undefined) {
            addTitleVariant(`${seriesName} S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`);
            addTitleVariant(`${seriesName} Season ${seasonNumber}`);
            addTitleVariant(`${seriesName} 第${seasonNumber}季`);
            addTitleVariant(`${seriesName} ${seasonNumber}`);
            if (animeOriginalTitle) {
                addTitleVariant(`${animeOriginalTitle} S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`);
                addTitleVariant(`${animeOriginalTitle} Season ${seasonNumber}`);
                addTitleVariant(`${animeOriginalTitle} 第${seasonNumber}季`);
                addTitleVariant(`${animeOriginalTitle} ${seasonNumber}`);
            }
        }

        // 参考embyToLocalPlayer项目的方式构建流媒体URL
        let streamUrl = null;
        if (mediaSource) {
            const itemId = item.Id;
            const mediaSourceId = mediaSource.Id;
            const deviceId = ApiClient.deviceId();
            const apiKey = ApiClient.accessToken();
            const serverAddress = ApiClient.serverAddress().replace(/\/$/, '');
            const container = item.Path ? item.Path.split('.').pop() : 'mkv';
            const streamParams = new URLSearchParams();
            streamParams.set('DeviceId', deviceId);
            streamParams.set('MediaSourceId', mediaSourceId);
            streamParams.set('api_key', apiKey);
            streamParams.set('Static', 'true');
            streamParams.set('Container', container);
            streamUrl = `${serverAddress}/Videos/${itemId}/stream?${streamParams.toString()}`;

            console.log(`[Stream] 认证信息 - ApiKey: ${apiKey ? '已获取' : '未获取'}, DeviceId: ${deviceId}`);
        } else {
            console.warn(`[Stream] 无MediaSource，无法构建流媒体URL`);
        }

        return {
            itemId: item.Id,
            _id: _id,
            _id_key: _id_key,
            _season_key: _season_key,
            _episode_key: _episode_key,
            animeId: animeId,
            episode: episode, // this is episode index, not a program index
            animeName: animeName,
            animeOriginalTitle,
            seriesOrMovieId,
            mediaType: item.Type,
            seasonId: item.SeasonId,
            titleVariants,
            fileName,
            mediaPath,
            providerIds,
            tmdbId: providerIds.Tmdb || providerIds.TMDB || '',
            // 提取匹配所需的文件信息
            streamUrl: streamUrl,
            size: (mediaSource && mediaSource.Size) || item.Size,
            duration: ((mediaSource && mediaSource.RunTimeTicks) || item.RunTimeTicks || 0) / 10000000, // Ticks to seconds
            episodeName: episodeName,
            seriesName,
            seasonNumber,
            episodeNumber,
        };
    }

    function getApiConfigs() {
        return {
            official: {
                name: '官方API',
                prefix: corsProxy + 'https://api.dandanplay.net/api/v2',
                enabled: lsGetItem(lsKeys.useOfficialApi.id),
            },
            custom: {
                name: '自定义API',
                prefix: lsGetItem(lsKeys.customApiPrefix.id),
                enabled: lsGetItem(lsKeys.useCustomApi.id),
            },
        };
    }

    function getApiPriority() {
        const stored = lsGetItem(lsKeys.apiPriority.id);
        if (Array.isArray(stored)) { return stored; }
        return stored === 'custom' ? ['custom', 'official'] : ['official', 'custom'];
    }

    function getEnabledApis(apiConfigs = getApiConfigs(), apiPriority = getApiPriority()) {
        const orderedKeys = apiPriority.slice();
        Object.keys(apiConfigs).forEach(apiKey => {
            if (!orderedKeys.includes(apiKey)) { orderedKeys.push(apiKey); }
        });
        return orderedKeys
            .map(apiKey => ({ apiKey, config: apiConfigs[apiKey] }))
            .filter(entry => entry.config && entry.config.enabled
                && typeof entry.config.prefix === 'string' && entry.config.prefix.trim());
    }

    function getEpisodeCacheKey(_episode_key) {
        const enabledApis = getEnabledApis().map(entry => entry.apiKey);
        // 1.48 修复了伪哈希、错季候选和集数选择。升级逐集缓存命名空间，
        // 避免旧版自动写入的错误结果继续短路新匹配；季度手动映射使用独立 key，仍会保留。
        return lsLocalKeys.apiPrefix + `v2_${enabledApis.join('_')}_` + _episode_key;
    }

    // 手动选过的季度映射优先于哈希和模糊猜测，并保留其 API 来源。
    async function lsSeasonSearchEpisodes(_season_key, episode, apiConfigs, apiPriority, itemInfoMap = {}, signal) {
        const seasonInfoListStr = window.localStorage.getItem(_season_key);
        if (!seasonInfoListStr) { return null; }
        let seasonInfoList;
        try {
            seasonInfoList = JSON.parse(seasonInfoListStr);
        } catch (error) {
            console.warn('seasonInfo 缓存损坏，忽略:', error);
            return null;
        }
        if (!Array.isArray(seasonInfoList)) { return null; }

        const enabledApis = getEnabledApis(apiConfigs, apiPriority);
        for (let i = seasonInfoList.length - 1; i >= 0; i--) {
            const seasonInfo = seasonInfoList[i];
            if (!seasonInfo || !seasonInfo.name) { continue; }
            const newEpisode = Number(episode) + Number(seasonInfo.episodeOffset || 0);
            if (!Number.isFinite(newEpisode) || newEpisode <= 0) { continue; }
            const orderedApis = enabledApis.slice().sort((a, b) => {
                const aPreferred = a.config.prefix === seasonInfo.apiPrefix ? 1 : 0;
                const bPreferred = b.config.prefix === seasonInfo.apiPrefix ? 1 : 0;
                return bPreferred - aPreferred;
            });
            for (const entry of orderedApis) {
                const tmdbId = entry.apiKey === 'official' ? itemInfoMap.tmdbId : null;
                const animaInfo = await fetchSearchEpisodes(
                    seasonInfo.name,
                    newEpisode,
                    entry.config.prefix,
                    tmdbId,
                    signal
                );
                const selectedAnime = selectBestMatch(seasonInfo.name, animaInfo && animaInfo.animes, {
                    seasonNumber: itemInfoMap.seasonNumber,
                    episode: newEpisode,
                    mediaType: itemInfoMap.mediaType,
                    animeId: seasonInfo.animeId,
                    episodeWasFiltered: true,
                });
                if (!selectedAnime) { continue; }
                seasonInfo.apiPrefix = entry.config.prefix;
                seasonInfo.apiName = entry.config.name;
                seasonInfo.animeId = selectedAnime.animeId;
                window.localStorage.setItem(_season_key, JSON.stringify(seasonInfoList));
                console.log(`命中seasonInfo缓存: ${seasonInfo.name},偏移量: ${seasonInfo.episodeOffset},集: ${newEpisode}`);
                return {
                    animaInfo: { animes: [selectedAnime] },
                    newEpisode,
                    apiPrefix: entry.config.prefix,
                    apiName: entry.config.name,
                };
            }
        }
        return null;
    }

    async function autoFailback(animeName, episodeIndex, seriesOrMovieId, apiConfig, context = {}, signal) {
        if (context.mediaType === 'Movie') {
            const movieResult = await movieAutoFailback(animeName, apiConfig.prefix, context, signal);
            if (movieResult) { return movieResult; }
        }
        const seriesOrMovieInfo = await ApiClient.getItem(ApiClient.getCurrentUserId(), seriesOrMovieId);
        const animeOriginalTitle = seriesOrMovieInfo && seriesOrMovieInfo.OriginalTitle;
        return oriTitleAutoFailback(animeName, episodeIndex, animeOriginalTitle, apiConfig.prefix, context, signal);
    }

    async function tmdbAutoFailback(animeName, episodeIndex, tmdbId, prefix, context = {}, signal) {
        if (!tmdbId) { return null; }
        console.log(`标题名: ${animeName},自动匹配未查询到结果,将使用元信息中的 tmdbId,重试一次`);
        const animaInfo = await fetchSearchEpisodes(animeName, episodeIndex, prefix, tmdbId, signal);
        const selectedAnime = selectBestMatch(animeName, animaInfo && animaInfo.animes, {
            ...context,
            episode: episodeIndex,
            episodeWasFiltered: true,
        });
        return selectedAnime ? { animeName, animaInfo: { animes: [selectedAnime] } } : null;
    }

    async function oriTitleAutoFailback(animeName, episodeIndex, animeOriginalTitle, prefix, context = {}, signal) {
        // from: https://github.com/Izumiko/jellyfin-danmaku/blob/jellyfin/ede.js#L886
        // const seriesOrMovieInfo = await ApiClient.getItem(ApiClient.getCurrentUserId(), seriesOrMovieId);
        // if (!seriesOrMovieInfo.OriginalTitle) { return null; }
        if (!animeOriginalTitle) { return null; }
        console.log(`标题名: ${animeName},自动匹配未查询到结果,将使用原标题名,重试一次`);
        const animaInfo = await fetchSearchEpisodes(animeOriginalTitle, episodeIndex, prefix, null, signal);
        const selectedAnime = selectBestMatch(animeOriginalTitle, animaInfo && animaInfo.animes, {
            ...context,
            episode: episodeIndex,
            episodeWasFiltered: true,
        });
        if (!selectedAnime) { return null; }
        console.log(`使用原标题名: ${animeOriginalTitle},自动匹配成功`);
        return { animeName, animaInfo: { animes: [selectedAnime] }, animeOriginalTitle };
    }

    async function movieAutoFailback(animeName, prefix, context = {}, signal) {
        console.log(`自动匹配未查询到结果,可能为非番剧,将移除章节过滤,重试一次`);
        const animaInfo = await fetchSearchEpisodes(animeName, null, prefix, null, signal);
        const selectedAnime = selectBestMatch(animeName, animaInfo && animaInfo.animes, {
            ...context,
            mediaType: 'Movie',
            episode: 'movie',
        });
        return selectedAnime ? { animeName, animaInfo: { animes: [selectedAnime] } } : null;
    }

    // 智能匹配函数：从候选列表中选择最佳匹配
    function selectBestMatch(searchTitle, candidates, context = {}) {
        if (!Array.isArray(candidates) || candidates.length === 0) { return null; }
        const parsedSearch = parseSearchKeyword(searchTitle || '');
        const expectedSeason = Number.isFinite(Number(context.seasonNumber))
            ? Number(context.seasonNumber)
            : parsedSearch.season;
        const hasExpectedSeason = expectedSeason !== null && expectedSeason !== undefined
            && Number.isFinite(Number(expectedSeason));
        const expectedEpisode = context.episode === 'movie' || context.episode === undefined
            ? parsedSearch.episode
            : Number(context.episode);
        const expectedTitle = normalizeTitle(parsedSearch.title);
        if (!expectedTitle && !context.trustExactHash) { return null; }

        const scoredCandidates = [];
        candidates.forEach(candidate => {
            if (!candidate || !candidate.animeTitle) { return; }
            const type = String(candidate.type || '').toLowerCase();
            if (context.mediaType === 'Movie' && type && type !== 'movie') { return; }
            if (context.mediaType === 'Episode' && type) {
                const allowedTypes = Number(expectedSeason) === 0
                    ? ['tvseries', 'web', 'ova', 'tvspecial']
                    : ['tvseries', 'web'];
                if (!allowedTypes.includes(type)) { return; }
            }

            const parsedCandidate = parseSearchKeyword(candidate.animeTitle);
            const hasCandidateSeason = parsedCandidate.season !== null && parsedCandidate.season !== undefined
                && Number.isFinite(Number(parsedCandidate.season));
            if (hasExpectedSeason && hasCandidateSeason
                && Number(parsedCandidate.season) !== Number(expectedSeason)) {
                return;
            }

            const episodes = Array.isArray(candidate.episodes) && candidate.episodes.length
                ? candidate.episodes
                : (candidate.episodeId ? [candidate] : []);
            let selectedEpisode = null;
            if (context.trustExactHash && episodes.length === 1) {
                selectedEpisode = episodes[0];
            } else if (Number.isFinite(expectedEpisode)) {
                const exactEpisodes = episodes.filter(item => extractEpisodeNumber(item) === expectedEpisode);
                if (exactEpisodes.length === 1) {
                    selectedEpisode = exactEpisodes[0];
                } else if (context.episodeWasFiltered && episodes.length === 1
                    && extractEpisodeNumber(episodes[0]) === null) {
                    // /search/episodes 已由服务端按 episode 过滤；仅在返回唯一且标题无编号时接受。
                    selectedEpisode = episodes[0];
                } else {
                    return;
                }
            } else if (context.mediaType === 'Movie' && episodes.length === 1) {
                selectedEpisode = episodes[0];
            } else {
                return;
            }

            const normalizedCandidate = normalizeTitle(parsedCandidate.title);
            if (!normalizedCandidate && !context.trustExactHash) { return; }
            const providerSeasonConfirmed = context.mediaType === 'Movie'
                || !hasExpectedSeason
                || Number(expectedSeason) === 1
                || (parsedSearch.season !== null
                    && Number(parsedSearch.season) === Number(expectedSeason))
                || (hasCandidateSeason
                    && Number(parsedCandidate.season) === Number(expectedSeason));
            const providerTrusted = !!context.providerIdFiltered
                && candidates.length === 1
                && providerSeasonConfirmed;
            let score = context.trustExactHash || providerTrusted
                ? 1
                : calculateStringSimilarity(expectedTitle, normalizedCandidate);
            if (!context.trustExactHash && !providerTrusted && expectedTitle === normalizedCandidate) { score = 1; }
            if (expectedSeason && parsedCandidate.season === expectedSeason) { score += 0.08; }
            if (context.animeId != null && context.animeId != -1 && candidate.animeId == context.animeId) {
                score += 0.2;
            }
            scoredCandidates.push({
                candidate: {
                    ...candidate,
                    episodes: [selectedEpisode],
                },
                score,
                providerTrusted,
            });
        });

        scoredCandidates.sort((a, b) => b.score - a.score);
        if (scoredCandidates.length === 0
            || (!scoredCandidates[0].providerTrusted
                && scoredCandidates[0].score < (context.trustExactHash ? 1 : 0.78))) {
            return null;
        }
        if (scoredCandidates.length > 1
            && scoredCandidates[0].candidate.animeId != scoredCandidates[1].candidate.animeId
            && scoredCandidates[0].score - scoredCandidates[1].score < 0.06) {
            console.warn('[智能匹配] 候选过于接近，拒绝自动选择，请手动确认');
            return null;
        }
        console.log(`[智能匹配] 选择: "${scoredCandidates[0].candidate.animeTitle}" (得分: ${scoredCandidates[0].score.toFixed(2)})`);
        return scoredCandidates[0].candidate;
    }

    function extractEpisodeNumber(episodeInfo) {
        if (!episodeInfo) { return null; }
        if (episodeInfo.episodeNumber !== undefined
            && episodeInfo.episodeNumber !== null
            && episodeInfo.episodeNumber !== '') {
            const explicitNumber = Number(episodeInfo.episodeNumber);
            if (Number.isFinite(explicitNumber)) { return explicitNumber; }
        }
        const title = String(episodeInfo.episodeTitle || '');
        const patterns = [
            /第\s*(\d+(?:\.\d+)?)\s*[话集回]/i,
            /(?:^|\s)(?:EP?|Episode)\s*0*(\d+(?:\.\d+)?)(?:\s|$|[-:：.、])/i,
            /^\s*0*(\d+(?:\.\d+)?)(?:\s|$|[-:：.、])/,
            /\[\s*0*(\d+(?:\.\d+)?)\s*\]/,
        ];
        for (const pattern of patterns) {
            const match = pattern.exec(title);
            if (match) { return Number(match[1]); }
        }
        return null;
    }

    // 计算匹配得分
    function calculateMatchScore(searchTitle, candidate) {
        const score = {
            titleSimilarity: 0,
            typeBonus: 0,
            keywordMatch: 0,
            exactMatch: 0,
            total: 0
        };

        // 0. 精确匹配检查 (权重: 0.4)
        const normalizedSearch = normalizeTitle(searchTitle);
        const normalizedCandidate = normalizeTitle(candidate.animeTitle);
        if (normalizedSearch === normalizedCandidate) {
            score.exactMatch = 0.4;
        } else if (normalizedCandidate.includes(normalizedSearch) || normalizedSearch.includes(normalizedCandidate)) {
            score.exactMatch = 0.3;
        }

        // 1. 标题相似度 (权重: 0.5)
        score.titleSimilarity = calculateStringSimilarity(searchTitle, candidate.animeTitle) * 0.5;

        // 2. 类型加分 (权重: 0.1)
        if (candidate.type === 'tvseries') {
            score.typeBonus = 0.1; // TV动画优先
        } else if (candidate.type === 'tvspecial') {
            score.typeBonus = 0.08; // TV特别版次优先
        } else if (candidate.type === 'web') {
            score.typeBonus = 0.06; // 网络放送
        } else if (candidate.type === 'ova') {
            score.typeBonus = 0.04; // OVA
        } else if (candidate.type === 'movie') {
            score.typeBonus = 0.02; // 剧场版权重降低
        }

        // 3. 关键词匹配 (权重: 0.1)
        const searchKeywords = extractKeywords(searchTitle);
        const candidateKeywords = extractKeywords(candidate.animeTitle);
        const keywordMatches = searchKeywords.filter(keyword =>
            candidateKeywords.some(ck => ck.includes(keyword) || keyword.includes(ck))
        ).length;
        score.keywordMatch = (keywordMatches / Math.max(searchKeywords.length, 1)) * 0.1;

        score.total = score.exactMatch + score.titleSimilarity + score.typeBonus + score.keywordMatch;
        return score;
    }

    // 标题标准化函数
    function normalizeTitle(title) {
        let normalized = String(title || '');
        if (typeof normalized.normalize === 'function') {
            normalized = normalized.normalize('NFKC');
        }
        return normalized
            .toLowerCase()
            .replace(/[：:]/g, '')
            .replace(/\s+/g, ' ')
            .replace(/[^\w\s\u00c0-\u024f\u0400-\u04ff\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g, '')
            .trim();
    }

    // 解析搜索关键词，提取标题、季数和集数
    function parseSearchKeyword(keyword) {
        keyword = String(keyword || '').trim();

        // 1. 优先匹配 SXXEXX 格式
        const sePattern = /^(.+?)\s*S(\d{1,2})E(\d{1,4})(?:\b|$)/i;
        const seMatch = sePattern.exec(keyword);
        if (seMatch) {
            return {
                title: seMatch[1].trim(),
                season: parseInt(seMatch[2]),
                episode: parseInt(seMatch[3])
            };
        }

        // 2. 匹配季度信息
        const seasonPatterns = [
            // S01, Season 1
            { pattern: /^(.*?)\s*(?:S|Season)\s*(\d{1,2})$/i, handler: (m) => parseInt(m[2]) },
            // 第一季, 第二部
            { pattern: /^(.*?)\s*第\s*([一二三四五六七八九十\d]+)\s*[季部]$/i,
              handler: (m) => {
                  const seasonMap = {'一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10};
                  return seasonMap[m[2]] || parseInt(m[2]);
              }
            },
            // 罗马数字 Ⅰ-Ⅻ
            { pattern: /^(.*?)\s*([Ⅰ-Ⅻ])$/,
              handler: (m) => {
                  const romanMap = {'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4, 'Ⅴ': 5, 'Ⅵ': 6, 'Ⅶ': 7, 'Ⅷ': 8, 'Ⅸ': 9, 'Ⅹ': 10, 'Ⅺ': 11, 'Ⅻ': 12};
                  return romanMap[m[2].toUpperCase()];
              }
            },
            // ASCII 罗马数字 I-XII（例如 OVERLORD IV）
            { pattern: /^(.*?)\s+(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)$/i,
              handler: (m) => {
                  const romanMap = {I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12};
                  return romanMap[m[2].toUpperCase()];
              }
            },
            // 普通数字
            { pattern: /^(.*?)\s+(\d{1,2})$/, handler: (m) => parseInt(m[2]) }
        ];

        for (const {pattern, handler} of seasonPatterns) {
            const match = pattern.exec(keyword);
            if (match) {
                try {
                    const title = match[1].trim();
                    const season = handler(match);
                    // 避免将年份误认为季度
                    if (season && !(title.length > 4 && /\d{4}$/.test(title))) {
                        return { title, season, episode: null };
                    }
                } catch (e) {
                    continue;
                }
            }
        }

        // 3. 如果没有匹配到特定格式，则返回原始标题
        return { title: keyword, season: null, episode: null };
    }

    // 计算字符串相似度 (简化版编辑距离)
    function calculateStringSimilarity(str1, str2) {
        const s1 = str1.toLowerCase().replace(/[：:]/g, '');
        const s2 = str2.toLowerCase().replace(/[：:]/g, '');

        if (s1 === s2) return 1.0;
        if (s1.includes(s2) || s2.includes(s1)) return 0.8;

        // 计算编辑距离
        const matrix = [];
        for (let i = 0; i <= s1.length; i++) {
            matrix[i] = [i];
        }
        for (let j = 0; j <= s2.length; j++) {
            matrix[0][j] = j;
        }

        for (let i = 1; i <= s1.length; i++) {
            for (let j = 1; j <= s2.length; j++) {
                if (s1.charAt(i - 1) === s2.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }

        const maxLength = Math.max(s1.length, s2.length);
        return maxLength === 0 ? 1 : (maxLength - matrix[s1.length][s2.length]) / maxLength;
    }

    // 提取关键词
    function extractKeywords(title) {
        // 移除常见的无意义词汇
        const stopWords = [
            '第', '季', '部', '篇', '章', '话', '集', '期', 
            'season', 'episode', 'ep', 'ova', 'tv', 'movie', 
            'special', 'the', 'of', 'and', 'in', 'to', 'a', 'an'
        ];

        return title
            .toLowerCase()
            .replace(/[：:]/g, ' ')
            .replace(/[^\w\s\u4e00-\u9fff]/g, ' ') // 保留中文、英文、数字和空格
            .split(/[\s\u3000]+/)
            .filter(word => word.length > 1) // 过滤单字符
            .filter(word => !stopWords.includes(word)) // 过滤停用词
            .filter(word => !/^\d+$/.test(word)) // 过滤纯数字
            .map(word => word.trim());
    }

    async function fetchMatchApi(payload, prefix, signal) {
        const apiPrefix = typeof prefix === 'string' && prefix.trim()
            ? prefix.trim().replace(/\/$/, '')
            : dandanplayApi.prefix.replace(/\/$/, '');
        const url = `${apiPrefix}/match`;
        console.log(`[自动匹配] 尝试 match 接口`);
        try {
            const requestHeaders = {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            };

            const requestBody = JSON.stringify(payload);

            const response = await fetch(url, {
                method: 'POST',
                headers: requestHeaders,
                body: requestBody,
                signal,
            });

            if (!response.ok) {
                const responseText = await response.text();
                console.warn(`[自动匹配] match 失败: HTTP ${response.status}`);
                throw new Error(`HTTP error! Status: ${response.status}, Body: ${responseText}`);
            }

            const matchResult = await response.json();
            console.log(`[自动匹配] match 成功`);

            // 统一 /match 和 /search/episodes 的返回格式
            if (matchResult && matchResult.matches) {
                matchResult.animes = matchResult.matches;
                delete matchResult.matches;
            }
            return matchResult;
        } catch (error) {
            if (error && error.name === 'AbortError') { throw error; }
            console.warn(`[自动匹配] match 失败:`, error.message || error);
            return null;
        }
    }

    async function calculateFileHash(streamUrl, fileSize, signal) {
        if (!streamUrl || !fileSize) {
            console.warn('缺少 streamUrl 或 fileSize，无法计算哈希。');
            return null;
        }

        const CHUNK_SIZE = 16 * 1024 * 1024;
        const targetLength = Math.min(Number(fileSize), CHUNK_SIZE);
        if (!Number.isFinite(targetLength) || targetLength <= 0) { return null; }
        const spark = new SparkMD5.ArrayBuffer();
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const abortFromParent = () => { if (controller) { controller.abort(); } };
        if (signal) {
            if (signal.aborted) { throw createAbortError('文件哈希计算已取消'); }
            if (controller && typeof signal.addEventListener === 'function') {
                signal.addEventListener('abort', abortFromParent, { once: true });
            }
        }
        const timeoutId = controller ? setTimeout(() => controller.abort(), 30000) : null;

        try {
            const response = await fetch(streamUrl, {
                headers: {
                    'Accept': '*/*',
                    'Range': `bytes=0-${targetLength - 1}`,
                },
                signal: controller ? controller.signal : signal,
            });
            if (!response.ok) {
                throw new Error(`下载文件头部失败: ${response.status} ${response.statusText}`);
            }

            let received = 0;
            if (response.body && typeof response.body.getReader === 'function') {
                const reader = response.body.getReader();
                while (received < targetLength) {
                    const result = await reader.read();
                    if (result.done) { break; }
                    const remaining = targetLength - received;
                    const chunk = result.value.byteLength > remaining
                        ? result.value.subarray(0, remaining)
                        : result.value;
                    spark.append(chunk);
                    received += chunk.byteLength;
                }
                if (received >= targetLength) {
                    try { await reader.cancel(); } catch (error) { /* response may already be closed */ }
                }
            } else {
                const buffer = await response.arrayBuffer();
                const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, targetLength));
                spark.append(bytes);
                received = bytes.byteLength;
            }
            if (received < targetLength) {
                throw new Error(`文件头部数据不完整: ${received}/${targetLength}`);
            }
            const hash = spark.end();
            console.log(`[Hash] 已计算文件前 ${(received / 1024 / 1024).toFixed(2)} MiB 的 MD5: ${hash}`);
            return hash;
        } catch (error) {
            if (signal && signal.aborted) { throw error; }
            console.warn('[Hash] 文件哈希计算过程中发生错误:', error);
            return null;
        } finally {
            if (timeoutId) { clearTimeout(timeoutId); }
            if (signal && controller && typeof signal.removeEventListener === 'function') {
                signal.removeEventListener('abort', abortFromParent);
            }
        }
    }

    /**
     * 解析 "XXXX SXXEXX" 格式的标题
     * @param {string} animeName - 完整的动画标题
     * @returns {{title: string, season: number|null, episode: number|null}}
     */
    function parseAnimeName(animeName) {
        const match = animeName.match(/^(.*?)\s*[Ss](\d{1,2})[Ee](\d{1,4})\b/);
        if (match) {
            return {
                title: match[1].replace(/[\._]/g, ' ').trim(),
                season: parseInt(match[2], 10),
                episode: parseInt(match[3], 10)
            };
        }
        // 如果不匹配，返回原始标题和null
        return {
            title: animeName,
            season: null,
            episode: null
        };
    }

    async function searchEpisodes(itemInfoMap, signal) {
        const { _season_key, animeName, episodeName, episode } = itemInfoMap;
        console.log(`[自动匹配] 标题名: ${episodeName}` + (episode ? `,章节过滤: ${episode}` : ''));
        const apiPriority = getApiPriority();
        const apiConfigs = getApiConfigs();
        const enabledApis = getEnabledApis(apiConfigs, apiPriority);
        if (enabledApis.length === 0) { return null; }

        // 用户手动修正过的季度/偏移映射是最强的本地证据。
        const cachedSeason = await lsSeasonSearchEpisodes(
            _season_key, episode, apiConfigs, apiPriority, itemInfoMap, signal
        );
        if (cachedSeason) {
            return {
                animeOriginalTitle: itemInfoMap.animeOriginalTitle || '',
                animaInfo: cachedSeason.animaInfo,
                bgmEpisodeIndex: cachedSeason.newEpisode - 1,
                apiPrefix: cachedSeason.apiPrefix,
                apiName: cachedSeason.apiName,
            };
        }

        const hashMatchResult = await tryMatchByHash(itemInfoMap, apiConfigs, apiPriority, signal);
        if (hashMatchResult) { return hashMatchResult; }

        const titleVariants = Array.isArray(itemInfoMap.titleVariants)
            ? itemInfoMap.titleVariants.slice()
            : [episodeName, animeName];
        const seenTitles = new Set();
        for (const entry of enabledApis) {
            for (const rawTitle of titleVariants) {
                if (!rawTitle) { continue; }
                const parsed = parseSearchKeyword(rawTitle);
                let searchTitle = rawTitle;
                let searchEpisode = episode === 'movie' ? null : Number(episode);
                if (entry.apiKey === 'official' && parsed.season) {
                    searchTitle = parsed.season === 1
                        ? parsed.title
                        : `${parsed.title} 第${parsed.season}季`;
                    if (parsed.episode) { searchEpisode = parsed.episode; }
                }
                const queryKey = `${entry.apiKey}|${normalizeTitle(searchTitle)}|${searchEpisode}`;
                if (seenTitles.has(queryKey)) { continue; }
                seenTitles.add(queryKey);
                const animaInfo = await fetchSearchEpisodes(
                    searchTitle,
                    searchEpisode,
                    entry.config.prefix,
                    entry.apiKey === 'official' ? itemInfoMap.tmdbId : null,
                    signal
                );
                const candidates = animaInfo && animaInfo.animes;
                const selectedAnime = selectBestMatch(searchTitle, candidates, {
                    seasonNumber: itemInfoMap.seasonNumber,
                    episode: episode === 'movie' ? 'movie' : searchEpisode,
                    mediaType: itemInfoMap.mediaType,
                    animeId: itemInfoMap.animeId,
                    episodeWasFiltered: searchEpisode !== null && Number.isFinite(Number(searchEpisode)),
                    providerIdFiltered: entry.apiKey === 'official'
                        && !!itemInfoMap.tmdbId
                        && Array.isArray(candidates)
                        && candidates.length === 1,
                });
                if (!selectedAnime) { continue; }
                return {
                    animeOriginalTitle: itemInfoMap.animeOriginalTitle || '',
                    animaInfo: { animes: [selectedAnime] },
                    apiPrefix: entry.config.prefix,
                    apiName: entry.config.name,
                };
            }
        }
        return null;
    }

    async function tryMatchByHash(itemInfoMap, apiConfigs, apiPriority, signal) {
        const { fileName, streamUrl, size, duration } = itemInfoMap;
        if (!streamUrl || !size) {
            console.warn('[Hash] 缺少播放链接或文件大小，跳过 /match，禁止使用伪哈希。');
            return null;
        }
        const fileHash = await calculateFileHash(streamUrl, size, signal);
        if (!fileHash) { return null; }
        const matchPayload = {
            fileName,
            fileHash,
            fileSize: Number(size) || 0,
            videoDuration: Math.floor(duration || 0),
            matchMode: 'hashAndFileName',
        };

        for (const entry of getEnabledApis(apiConfigs, apiPriority)) {
            const matchResult = await fetchMatchApi(matchPayload, entry.config.prefix, signal);
            const selectedAnime = selectBestMatch(
                itemInfoMap.episodeName || itemInfoMap.animeName,
                matchResult && matchResult.animes,
                {
                    seasonNumber: itemInfoMap.seasonNumber,
                    episode: itemInfoMap.episode,
                    mediaType: itemInfoMap.mediaType,
                    animeId: itemInfoMap.animeId,
                    trustExactHash: !!(matchResult && matchResult.isMatched),
                }
            );
            if (!selectedAnime) { continue; }
            const selectedEpisode = selectedAnime.episodes[0];
            return {
                directMatch: true,
                apiPrefix: entry.config.prefix,
                apiName: entry.config.name,
                episodeInfo: {
                    ...selectedAnime,
                    episodeId: selectedEpisode.episodeId,
                    episodeTitle: selectedEpisode.episodeTitle,
                },
            };
        }
        return null;
    }

    async function getEpisodeInfo(is_auto = true, signal, expectedItemId) {
        const itemInfoMap = await getMapByEmbyItemInfo(expectedItemId);
        if (!itemInfoMap) { return null; }
        const { _episode_key, episode, seriesOrMovieId } = itemInfoMap;
        const unique_episode_key = getEpisodeCacheKey(_episode_key);
        if (is_auto) {
            const cached = window.localStorage.getItem(unique_episode_key);
            if (cached) {
                try { return JSON.parse(cached); } catch (error) { console.warn('章节缓存损坏，重新匹配:', error); }
            }
        }
        if (getEnabledApis().length === 0) { return null; }

        const res = await searchEpisodes(itemInfoMap, signal);
        if (!res) {
            console.log(`弹弹 Play 章节匹配失败`);
            appendvideoOsdDanmakuInfo();
            return null;
        }

        if (res.directMatch && res.episodeInfo) {
            const episodeIndex = isNaN(episode) ? 0 : episode - 1;
            const episodeInfo = {
                itemId: itemInfoMap.itemId,
                episodeId: res.episodeInfo.episodeId,
                episodeTitle: res.episodeInfo.episodeTitle,
                episodeIndex,
                bgmEpisodeIndex: episodeIndex,
                animeId: res.episodeInfo.animeId,
                animeTitle: res.episodeInfo.animeTitle,
                animeOriginalTitle: itemInfoMap.animeOriginalTitle || '',
                imageUrl: res.episodeInfo.imageUrl,
                apiName: res.apiName,
                apiPrefix: res.apiPrefix,
                seriesOrMovieId: seriesOrMovieId,
                seasonId: itemInfoMap.seasonId,
            };
            window.localStorage.setItem(unique_episode_key, JSON.stringify(episodeInfo));
            return episodeInfo;
        }

        const animes = res.animaInfo && res.animaInfo.animes;
        if (!Array.isArray(animes) || animes.length !== 1
            || !Array.isArray(animes[0].episodes) || animes[0].episodes.length !== 1) {
            console.log(`弹弹 Play 章节匹配失败`);
            appendvideoOsdDanmakuInfo();
            return null;
        }

        const selectedAnime = animes[0];
        const selectedEpisode = selectedAnime.episodes[0];
        const episodeIndex = isNaN(episode) ? 0 : episode - 1;
        const episodeInfo = {
            itemId: itemInfoMap.itemId,
            episodeId: selectedEpisode.episodeId,
            episodeTitle: selectedEpisode.episodeTitle,
            episodeIndex,
            bgmEpisodeIndex: res.bgmEpisodeIndex !== undefined ? res.bgmEpisodeIndex : episodeIndex,
            animeId: selectedAnime.animeId,
            animeTitle: selectedAnime.animeTitle,
            animeOriginalTitle: res.animeOriginalTitle || itemInfoMap.animeOriginalTitle || '',
            imageUrl: selectedAnime.imageUrl,
            apiName: res.apiName,
            apiPrefix: res.apiPrefix,
            seriesOrMovieId: seriesOrMovieId,
            seasonId: itemInfoMap.seasonId,
        };
        localStorage.setItem(unique_episode_key, JSON.stringify(episodeInfo));
        return episodeInfo;
    }

    // copy from https://github.com/Izumiko/jellyfin-danmaku/blob/74598c7bcb388f1288d6f7c7b03103e31af248ef/ede.js#L1069
    // thanks for Izumiko
    async function getCommentsByPluginApi(mediaServerItemId, signal) {
        // const path = window.location.pathname.replace(/\/web\/(index\.html)?/, '/api/danmu/');
        // const url = window.location.origin + path + jellyfinItemId + '/raw';
        const url = `${ApiClient.serverAddress()}/api/danmu/${mediaServerItemId}/raw?X-Emby-Token=${ApiClient.accessToken()}`;
        const response = await fetch(url, { signal: signal });
        if (!response.ok) {
            return null;
        }
        const xmlText = await response.text();
        if (!xmlText || xmlText.length === 0) {
            return null;
        }

        // parse the xml data
        // xml data: <d p="392.00000,1,25,16777215,0,0,[BiliBili]e6860b30,1723088443,1">弹幕内容</d>
        //           <d p="stime, type, fontSize, color, date, pool, sender, dbid, unknown">content</d>
        // comment data: {cid: "1723088443", p: "392.00,1,16777215,[BiliBili]e6860b30", m: "弹幕内容"}
        //               {cid: "dbid", p: "stime, type, color, sender", m: "content"}
        try {
            const parser = new DOMParser();
            const data = parser.parseFromString(xmlText, 'text/xml');
            const comments = [];

            for (const comment of data.getElementsByTagName('d')) {
                const p = comment.getAttribute('p').split(',').map(Number);
                const commentData = {
                    cid: p[7],
                    p: p[0] + ',' + p[1] + ',' + p[3] + ',' + p[6],
                    m: comment.textContent
                };
                comments.push(commentData);
            }

            return comments;
        } catch (error) {
            console.error('Failed to parse XML data:', error);
            return null;
        }
    }

    async function refreshPluginXml(mediaServerItemId) {
        const url = `${ApiClient.serverAddress()}/api/danmu/${mediaServerItemId}?option=Refresh&X-Emby-Token=${ApiClient.accessToken()}`;
        const response = await fetch(url);
        if (response.ok) {
            console.log(lsKeys.refreshPluginXml.name + ':成功');
        } else {
            throw new Error(lsKeys.refreshPluginXml.name + ':失败');
        }
    }

    function createAbortError(message) {
        const error = new Error(message || '操作已取消');
        error.name = 'AbortError';
        return error;
    }

    function isAbortError(error) {
        return !!error && (error.name === 'AbortError' || error.code === 20);
    }

    function removeAllById(id) {
        Array.from(document.querySelectorAll(`#${id}`)).forEach(element => element.remove());
    }

    function destroyDanmakuVisuals(resetComments = false) {
        const ede = window.ede;
        if (!ede) { return; }
        if (ede.ob) {
            ede.ob.disconnect();
            ede.ob = null;
        }
        if (ede.danmaku) {
            try {
                if (typeof ede.danmaku.destroy === 'function') {
                    ede.danmaku.destroy();
                } else if (typeof ede.danmaku.clear === 'function') {
                    ede.danmaku.clear();
                }
            } catch (error) {
                console.warn('销毁弹幕实例失败:', error);
            }
            ede.danmaku = null;
        }
        removeAllById(eleIds.danmakuWrapper);
        removeAllById(eleIds.progressBarLineChart);
        removeAllById(eleIds.videoOsdDanmakuTitle);
        if (ede.styledMedia) {
            ede.styledMedia.style.position = ede.originalMediaPosition || '';
            ede.styledMedia = null;
            ede.originalMediaPosition = '';
        }
        if (resetComments) {
            ede.commentsOriginal = [];
            ede.commentsParsed = [];
        }
    }

    function abortCurrentLoadController() {
        const ede = window.ede;
        if (ede && ede.loadController) {
            try { ede.loadController.abort(); } catch (error) { console.warn(error); }
            ede.loadController = null;
        }
    }

    function cancelActiveLoad() {
        const ede = window.ede;
        if (!ede) { return; }
        abortCurrentLoadController();
        ede.loadGeneration += 1;
        ede.loading = false;
        cancelWaiters('render');
    }

    function beginLoadContext(loadType, itemId, media, loading = true) {
        const ede = window.ede;
        abortCurrentLoadController();
        cancelWaiters('render');
        const generation = ++ede.loadGeneration;
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const targetItemId = itemId || ede.itemId || '';
        ede.loadController = controller;
        ede.activeLoadItemId = targetItemId;
        if (targetItemId) { ede.itemId = targetItemId; }
        ede.loading = loading;
        destroyDanmakuVisuals(true);
        return {
            generation: generation,
            controller: controller,
            signal: controller ? controller.signal : undefined,
            itemId: targetItemId,
            media: media,
            loadType: loadType,
        };
    }

    function beginRenderContext(itemId, media) {
        const ede = window.ede;
        abortCurrentLoadController();
        cancelWaiters('render');
        const generation = ++ede.loadGeneration;
        const targetItemId = itemId || ede.itemId || '';
        ede.activeLoadItemId = targetItemId;
        if (targetItemId) { ede.itemId = targetItemId; }
        ede.loading = false;
        destroyDanmakuVisuals(true);
        return {
            generation: generation,
            controller: null,
            signal: undefined,
            itemId: targetItemId,
            media: media,
            loadType: 'render',
        };
    }

    function isLoadContextCurrent(context, checkMedia = false) {
        const ede = window.ede;
        if (!ede || !context || ede.loadGeneration !== context.generation) { return false; }
        if (context.signal && context.signal.aborted) { return false; }
        if (context.itemId && ede.activeLoadItemId && context.itemId !== ede.activeLoadItemId) { return false; }
        if (checkMedia && context.media && getActiveMedia() !== context.media) { return false; }
        return true;
    }

    function assertLoadContext(context, checkMedia = false) {
        if (!isLoadContextCurrent(context, checkMedia)) {
            throw createAbortError('忽略已经过期的弹幕加载结果');
        }
    }

    function updateLoadContextItem(context, actualItemId) {
        assertLoadContext(context);
        if (context.itemId && actualItemId && context.itemId !== actualItemId) {
            window.ede.itemId = context.itemId;
            throw createAbortError(`播放项目已变化: ${actualItemId} -> ${context.itemId}`);
        }
        if (!context.itemId && actualItemId) {
            context.itemId = actualItemId;
            window.ede.activeLoadItemId = actualItemId;
        }
        if (context.itemId) { window.ede.itemId = context.itemId; }
    }

    async function createDanmaku(comments, loadContext) {
        let context = loadContext;
        if (!context) {
            context = beginRenderContext(window.ede.itemId, getActiveMedia());
        }
        if (!Array.isArray(comments)) {
            assertLoadContext(context);
            destroyDanmakuVisuals(true);
            return false;
        }
        const commentsParsed = danmakuParser(comments);
        const _comments = await danmakuFilter(commentsParsed, context);
        assertLoadContext(context, true);
        console.log('[加载]弹幕成功: ' + _comments.length);

        const _media = context.media;
        if (!_media) {
            throw new Error('用户已退出视频播放');
        }
        const _container = await waitForElement(mediaContainerQueryStr, null, 10000, check_interval, 'render');
        assertLoadContext(context, true);

        // 从最后一个 await 开始同步替换实例，避免并发 create 留下无引用的孤儿实例。
        destroyDanmakuVisuals(false);
        assertLoadContext(context, true);
        window.ede.commentsOriginal = comments;
        window.ede.commentsParsed = commentsParsed;
        if (!isVersionOld) {
            window.ede.styledMedia = _media;
            window.ede.originalMediaPosition = _media.style.position;
            _media.style.position = 'absolute';
        }
        const wrapperTop = 0; // 播放器 UI 顶部阴影
        const wrapper = document.createElement('div');
        wrapper.id = eleIds.danmakuWrapper;
        wrapper.style.position = 'fixed';
        wrapper.style.width = '100%';
        wrapper.style.height = `calc(${lsGetItem(lsKeys.heightPercent.id)}% - ${wrapperTop}px)`;
        wrapper.style.backgroundColor = lsGetItem(lsKeys.debugShowDanmakuWrapper.id) ? styles.colors.highlight : '';
        // wrapper.style.opacity = lsGetItem(lsKeys.fontOpacity.id); // 弹幕整体透明度
        wrapper.style.top = wrapperTop + 'px';
        wrapper.style.pointerEvents = 'none';
        _container.prepend(wrapper);
        const _speed = 144 * lsGetItem(lsKeys.speed.id);
        let danmaku;
        try {
            danmaku = new Danmaku({
                container: wrapper,
                media: _media,
                comments: _comments,
                engine: lsGetItem(lsKeys.engine.id),
                speed: _speed,
            });
        } catch (error) {
            wrapper.remove();
            throw error;
        }
        window.ede.danmaku = danmaku;
        lsGetItem(lsKeys.switch.id) ? danmaku.show() : danmaku.hide();
        let resizeQueued = false;
        window.ede.ob = new ResizeObserver(() => {
            if (resizeQueued || window.ede.danmaku !== danmaku) { return; }
            resizeQueued = true;
            const schedule = window.requestAnimationFrame || ((callback) => setTimeout(callback, 16));
            schedule(() => {
                resizeQueued = false;
                if (window.ede.danmaku !== danmaku) { return; }
                danmaku.resize();
                if (lsGetItem(lsKeys.osdLineChartEnable.id)) {
                    buildProgressBarChart(20);
                }
            });
        });
        window.ede.ob.observe(_container);
        // 自定义的 initH5VideoAdapter 下,解决暂停时暂停的弹幕再次加载会自动恢复问题
        if (_media.id === eleIds.h5VideoAdapter) {
            require(['playbackManager'], (playbackManager) => {
                if (isLoadContextCurrent(context, true) && playbackManager.getCurrentPlayer()
                    && playbackManager.getPlayerState().PlayState.IsPaused
                ) {
                    _media.dispatchEvent(new Event('pause'));
                }
            });
        }
        // 设置弹窗内的弹幕信息
        buildCurrentDanmakuInfo(currentDanmakuInfoContainerId);
        // 播放界面右下角添加弹幕信息
        appendvideoOsdDanmakuInfo(_comments.length);
        // 绘制弹幕进度条
        if (lsGetItem(lsKeys.osdLineChartEnable.id)) {
            buildProgressBarChart(20);
        }
        return true;
    }

    function buildProgressBarChart(chartHeightNum) {
        const chartEle = getById(eleIds.progressBarLineChart);
        if (chartEle) {
            chartEle.remove();
        }
        if (!window.ede.danmaku) {
            return;
        }
        const osdLineChartSkipFilter = lsGetItem(lsKeys.osdLineChartSkipFilter.id);
        const comments = osdLineChartSkipFilter ? window.ede.commentsParsed : window.ede.danmaku.comments;
        const container = getByClass(classes.videoOsdPositionSliderContainer);
        if (!comments || !container || (comments && comments.length === 0)) {
            return;
        }
        const progressBarWidth = container.offsetWidth;
        console.log('progressBarWidth: ' + progressBarWidth);
        const bulletChartCanvas = document.createElement('canvas');
        bulletChartCanvas.id = eleIds.progressBarLineChart;
        bulletChartCanvas.width = progressBarWidth;
        bulletChartCanvas.height = chartHeightNum;
        bulletChartCanvas.style.position = 'absolute';
        bulletChartCanvas.style.top = OS.isEmbyNoisyX() ? '-24px' : '-21px';
        bulletChartCanvas.style.pointerEvents = 'none';
        container.prepend(bulletChartCanvas);
        const ctx = bulletChartCanvas.getContext('2d');
        // 计算每个时间点的弹幕数量
        const maxTime = comments.reduce((max, comment) => Math.max(max, Number(comment.time) || 0), 0);
        const configuredTimeStep = Number(lsGetItem(lsKeys.osdLineChartTime.id));
        const baseTimeStep = Number.isFinite(configuredTimeStep) && configuredTimeStep > 0 ? configuredTimeStep : 5;
        const activeMedia = getActiveMedia();
        const mediaDuration = Number(activeMedia && activeMedia.duration);
        const durationLimit = Number.isFinite(mediaDuration) && mediaDuration > 0 ? mediaDuration : 24 * 60 * 60;
        const safeMaxTime = Math.min(maxTime, durationLimit);
        const desiredBucketCount = Math.max(1, Math.ceil(safeMaxTime / baseTimeStep));
        const bucketCount = Math.min(10000, desiredBucketCount);
        const timeStep = desiredBucketCount > bucketCount && safeMaxTime > 0
            ? safeMaxTime / bucketCount : baseTimeStep;
        const timeCounts = Array.from({ length: bucketCount }, () => 0);
        comments.forEach(c => {
            const index = Math.floor(c.time / timeStep);
            if (index >= 0 && index < timeCounts.length) {
                timeCounts[index]++;
            }
        });
        function drawLineChart(data) {
            ctx.clearRect(0, 0, progressBarWidth, chartHeightNum);
            const maxY = data.reduce((max, value) => Math.max(max, value), 0) || 1;
            const scale = chartHeightNum / maxY; // 用于拉长 y 轴间距
            ctx.beginPath();
            ctx.moveTo(0, chartHeightNum - data[0] * scale);
            for (let i = 1; i < data.length; i++) {
                const x = (i / (data.length - 1)) * progressBarWidth;
                const y = chartHeightNum - data[i] * scale;
                ctx.lineTo(x, y);
            }
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'; // 与次标题同色
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        drawLineChart(timeCounts);
        console.log('已重绘进度条弹幕数量折线图');
    }

    async function loadDanmaku(loadType = LOAD_TYPE.CHECK, requestedItemId = '') {
        const _media = getActiveMedia();
        if (!_media) {
            destroyDanmakuVisuals(true);
            console.warn('用户已退出视频播放,停止加载弹幕');
            return false;
        }

        // 新请求总是取代旧请求。旧 fetch 会被 abort，无法 abort 的旧异步结果也会被 generation 丢弃。
        const context = beginLoadContext(loadType, requestedItemId, _media, true);
        try {
            if (lsGetItem(lsKeys.useFetchPluginXml.id)) {
                const pluginItemInfo = await getMapByEmbyItemInfo(context.itemId);
                assertLoadContext(context, true);
                updateLoadContextItem(context, pluginItemInfo && pluginItemInfo.itemId);
                const pluginComments = await getCommentsByPluginApi(context.itemId, context.signal);
                assertLoadContext(context, true);
                if (Array.isArray(pluginComments) && pluginComments.length > 0) {
                    await createDanmaku(pluginComments, context);
                    assertLoadContext(context, true);
                    console.log(lsKeys.useFetchPluginXml.name + ':就位');
                    const pluginTitle = getById(eleIds.videoOsdDanmakuTitle);
                    if (pluginTitle && pluginTitle.innerText.includes('未匹配')) {
                        pluginTitle.innerText = `弹幕：${lsKeys.useFetchPluginXml.name} - ${pluginComments.length}条`;
                    }
                    markDanmakuControlsReady();
                    return true;
                }
                console.warn(lsKeys.useFetchPluginXml.name + '失败,尝试在线加载');
            }
            const loaded = await loadOnlineDanmaku(loadType, context);
            assertLoadContext(context, true);
            return loaded;
        } catch (error) {
            if (!isAbortError(error)) {
                console.error('弹幕加载失败:', error);
            }
            // 失败或空响应时维持清空状态，绝不继续显示上一集弹幕。
            if (isLoadContextCurrent(context)) {
                destroyDanmakuVisuals(true);
            } else if (window.ede.activeLoadItemId) {
                window.ede.itemId = window.ede.activeLoadItemId;
            }
            return false;
        } finally {
            if (isLoadContextCurrent(context)) {
                window.ede.loading = false;
                if (window.ede.loadController === context.controller) {
                    window.ede.loadController = null;
                }
            }
        }
    }

    function markDanmakuControlsReady() {
        const danmakuCtrEle = getById(eleIds.danmakuCtr);
        if (danmakuCtrEle && danmakuCtrEle.style.opacity !== '1') {
            danmakuCtrEle.style.opacity = '1';
        }
    }

    async function loadOnlineDanmaku(loadType, context) {
        const info = await getEpisodeInfo(loadType !== LOAD_TYPE.SEARCH, context.signal, context.itemId);
        assertLoadContext(context, true);
        if (!info || !info.episodeId) {
            throw new Error(loadType === LOAD_TYPE.INIT ? '弹幕未匹配' : '播放器未完成加载');
        }
        updateLoadContextItem(context, info.itemId);

        const previousInfo = window.ede.episode_info;
        if (previousInfo && previousInfo.episodeId !== info.episodeId) {
            window.ede.previous_episode_info = { ...previousInfo };
        }
        window.ede.episode_info = info;

        const episodeId = info.episodeId;
        let comments;
        if (loadType === LOAD_TYPE.RELOAD && Array.isArray(window.ede.danmuCache[episodeId])) {
            comments = window.ede.danmuCache[episodeId];
        } else {
            comments = await fetchComment(episodeId, context.signal, info.apiPrefix);
            assertLoadContext(context, true);
            if (!Array.isArray(comments)) {
                throw new Error('获取弹幕失败或响应为空');
            }
            window.ede.danmuCache[episodeId] = comments;
        }

        const itemExtCommentCache = window.ede.extCommentCache[context.itemId] || {};
        const extCommentLists = Object.values(itemExtCommentCache).filter(value => Array.isArray(value));
        const allComments = comments.concat(...extCommentLists);
        await createDanmaku(allComments, context);
        assertLoadContext(context, true);
        console.log('弹幕就位');
        markDanmakuControlsReady();
        return true;
    }

    async function danmakuFilter(comments, context) {
        let _comments = [...comments];
        danmakuAutoFilter(_comments);
        _comments = danmakuTypeFilter(_comments);
        _comments = danmakuSourceFilter(_comments);
        _comments = danmakuDensityLevelFilter(_comments);
        _comments = danmakuKeywordsFilter(_comments);
        _comments = await danmakuMergeSimilar(
            _comments, lsGetItem(lsKeys.mergeSimilarPercent.id), lsGetItem(lsKeys.mergeSimilarTime.id), context
        );
        return _comments;
    }

    function danmakuAutoFilter(comments) {
        const autoFilterCount = lsGetItem(lsKeys.autoFilterCount.id);
        if (autoFilterCount == 0 || comments.length < autoFilterCount) {
            return danmakuAutoFilterCancel();
        }
        let msg = `检测到 ${comments.length} 条弹幕 > ${lsKeys.autoFilterCount.name}:${autoFilterCount},准备开始自动过滤(单集有效)`;
        const initMsgLenth = msg.length;
        const heightPercent = lsGetItem(lsKeys.heightPercent.id);
        if (heightPercent > 90) {
            window.ede.tempLsValues[lsKeys.heightPercent.id] = heightPercent;
            lsSetItem(lsKeys.heightPercent.id, 90);
            msg += `\n已自动调整 ${lsKeys.heightPercent.name}:90`;
        }
        const typeFilter = lsGetItem(lsKeys.typeFilter.id);
        if (!typeFilter.includes(danmakuTypeFilterOpts.bottom.id)) {
            window.ede.tempLsValues[lsKeys.typeFilter.id] = typeFilter;
            const typeFilterTemp = [...typeFilter, danmakuTypeFilterOpts.bottom.id];
            lsSetItem(lsKeys.typeFilter.id, typeFilterTemp);
            msg += `\n已自动添加 ${lsKeys.typeFilter.name}:${danmakuTypeFilterOpts.bottom.name}`;
        }
        const mergeSimilarEnable = lsGetItem(lsKeys.mergeSimilarEnable.id);
        if (!mergeSimilarEnable) {
            window.ede.tempLsValues[lsKeys.mergeSimilarEnable.id] = mergeSimilarEnable;
            lsSetItem(lsKeys.mergeSimilarEnable.id, true);
            msg += `\n已自动调整 ${lsKeys.mergeSimilarEnable.name}:true`;
        }
        if (msg.length != initMsgLenth) {
            embyToast({ text: msg });
            console.log(msg);
        }
    }

    function danmakuAutoFilterCancel() {
        if (Object.keys(window.ede.tempLsValues).length > 0) {
            objectEntries(window.ede.tempLsValues).forEach(([key, val]) => lsSetItem(key, val));
            window.ede.tempLsValues = {};
            console.log('从临时值恢复用户值并重置');
        }
    }

    /** 过滤弹幕类型 */
    function danmakuTypeFilter(comments) {
        let idArray = lsGetItem(lsKeys.typeFilter.id);
        // 彩色过滤,只留下默认的白色
        if (idArray.includes(danmakuTypeFilterOpts.onlyWhite.id)) {
            comments = comments.filter(c => '#ffffff' === c.style.color.toLowerCase().slice(0, 7));
            idArray.splice(idArray.indexOf(danmakuTypeFilterOpts.onlyWhite.id), 1);
        }
        // 过滤滚动弹幕
        if (idArray.includes(danmakuTypeFilterOpts.rolling.id)) {
            comments = comments.filter(c => danmakuTypeFilterOpts.ltr.id !== c.mode
                && danmakuTypeFilterOpts.rtl.id !== c.mode);
            idArray.splice(idArray.indexOf(danmakuTypeFilterOpts.rolling.id), 1);
        }
        // 按 emoji 过滤
        if (idArray.includes(danmakuTypeFilterOpts.emoji.id)) {
            comments = comments.filter(c => !emojiRegex.test(c.text));
            idArray.splice(idArray.indexOf(danmakuTypeFilterOpts.emoji.id), 1);
        }
        // 过滤特定模式的弹幕
        if (idArray.length > 0) {
            comments = comments.filter(c => !idArray.includes(c.mode));
        }
        return comments;
    }

    /** 过滤弹幕来源平台 */
    function danmakuSourceFilter(comments) {
        return comments.filter(c => !(lsGetItem(lsKeys.sourceFilter.id).includes(c.source)));
    }

    /** 过滤弹幕密度等级,水平和垂直 */
    function danmakuDensityLevelFilter(comments) {
        let level = lsGetItem(lsKeys.filterLevel.id);
        if (level == 0) {
            return comments;
        }
        let limit = 9 - level * 2;
        let vertical_limit = 6;
        const secondCounts = new Map();
        const verticalCounts = new Map();
        const filteredComments = [];
        for (let index = 0; index < comments.length; index++) {
            let element = comments[index];
            const time = Number(element.time);
            // 异常 API 数据可能包含 NaN、负数或极大的时间值。Map 分桶不会创建巨型稀疏数组。
            if (!Number.isFinite(time) || time < 0) { continue; }
            const secondBucket = Math.ceil(time);
            const verticalBucket = Math.ceil(time / 3);
            const verticalCount = verticalCounts.get(verticalBucket) || 0;
            // TODO: 屏蔽过滤
            if (verticalCount < vertical_limit) {
                verticalCounts.set(verticalBucket, verticalCount + 1);
            } else {
                element.mode = 'rtl';
            }
            const secondCount = secondCounts.get(secondBucket) || 0;
            if (secondCount < limit) {
                secondCounts.set(secondBucket, secondCount + 1);
                filteredComments.push(element);
            }
        }
        return filteredComments;
    }

    /** 通过屏蔽关键词过滤弹幕 */
    function danmakuKeywordsFilter(comments) {
        if (!lsGetItem(lsKeys.filterKeywordsEnable.id)) { return comments; }
        const keywords = lsGetItem(lsKeys.filterKeywords.id)
            .split(/\r?\n/).map(k => k.trim()).filter(k => k.length > 0 && !k.startsWith('// '));
        if (keywords.length === 0) { return comments; }
        const cKeys = [ 'text', ...Object.keys(showSource) ];
        return comments.filter(comment =>
            !keywords.some(keyword => {
                try {
                    return cKeys.some(key => new RegExp(keyword).test(comment[key]));
                } catch (error) {
                    return cKeys.some(key => comment[key].includes(keyword));
                }
            })
        );
    }

    async function danmakuMergeSimilar(comments, threshold = 50, timeWindow = 15, context) {
        if (!lsGetItem(lsKeys.mergeSimilarEnable.id)) { return comments; }
    
        const mergedComments = [];
        const mergedIndexes = new Uint8Array(comments.length);
        const startTime = new Date().getTime();
        let chunkStartTime = startTime;
        let comparisonCount = 0;
    
        for (let i = 0; i < comments.length; i++) {
            if (mergedIndexes[i]) { continue; }
    
            let mergedComment = comments[i];
            let count = 1;
            let totalSimilarity = 0;
    
            for (let j = i + 1; j < comments.length && Math.abs(comments[j].time - comments[i].time) <= timeWindow; j++) {
                if (mergedIndexes[j]) { continue; }
    
                const similarity = similarityPercentage(mergedComment.text, comments[j].text);
                comparisonCount++;
                if (similarity >= threshold) {
                    count++;
                    mergedIndexes[j] = 1;
                    totalSimilarity += similarity;
                }
                if (comparisonCount % 100 === 0 && Date.now() - chunkStartTime > 12) {
                    await new Promise(resolve => setTimeout(resolve, 0));
                    if (context) { assertLoadContext(context, true); }
                    chunkStartTime = Date.now();
                }
            }
    
            if (count > 1) {
                mergedComment.text += ` [x${count}]`;
                mergedComment.xCount = count;
                mergedComment.xTotalSimilarity = totalSimilarity / count;
            }
    
            mergedComments.push(mergedComment);
        }
    
        const endTime = new Date().getTime();
        console.log(`danmakuMergeSimilar 耗时: ${endTime - startTime} 毫秒`);
    
        return mergedComments;
    }

    /**
     * 计算两个字符串之间的 Levenshtein 距离和相似度百分比
     * Levenshtein 距离表示将一个字符串转换为另一个字符串所需的最少单字符编辑操作次数(插入、删除、替换)
     * 相似度百分比是基于 Levenshtein 距离计算的,它表示两个字符串的相似程度,范围为 0 到 100
     * 相似度百分比的计算方式为：100 - (Levenshtein 距离 / 最大长度) * 100,确保结果在 0 到 100 的范围内
     *
     * @param {string} a - 第一个字符串
     * @param {string} b - 第二个字符串
     * @returns {Object} - 包含 Levenshtein 距离和相似度百分比的对象
     * @returns {number} - 两个字符串之间的相似度百分比,范围为 0 到 100
     */
    function similarityPercentage(a, b) {
        if (a === b) {
            return 100;
        }

        if (a.length > b.length) {
            [a, b] = [b, a];
        }

        let previousRow = Array.from({ length: a.length + 1 }, (_, i) => i);
        let currentRow = Array(a.length + 1);

        for (let j = 1; j <= b.length; j++) {
            currentRow[0] = j;

            for (let i = 1; i <= a.length; i++) {
                const substitutionCost = (a[i - 1] === b[j - 1]) ? 0 : 1;
                const insertionCost = previousRow[i] + 1;
                const deletionCost = currentRow[i - 1] + 1;

                currentRow[i] = Math.min(
                    previousRow[i - 1] + substitutionCost,
                    insertionCost,
                    deletionCost,
                );
            }

            [previousRow, currentRow] = [currentRow, previousRow];
        }

        const distance = previousRow[a.length];
        const maxLength = Math.max(a.length, b.length);
        const similarity = ((maxLength - distance) / maxLength) * 100;

        return similarity;
    }

    function danmakuParser($obj) {
        //const fontSize = Number(values[2]) || 25
        // 弹幕大小
        const fontSizeRate = lsGetItem(lsKeys.fontSizeRate.id);
        let fontSize = 25;
        // 播放页媒体次级标题 h3 元素
        const fontSizeReferent = getByClass(classes.videoOsdTitle);
        if (fontSizeReferent) {
            fontSize = parseFloat(getComputedStyle(fontSizeReferent).fontSize.replace('px', '')) * fontSizeRate;
        } else {
            fontSize = Math.round(
                (window.screen.height > window.screen.width
                    ? window.screen.width
                    : window.screen.height / 1080) * 18 * fontSizeRate
            );
        }
        const fontWeight = lsGetItem(lsKeys.fontWeight.id);
        const fontStyle = styles.fontStyles[lsGetItem(lsKeys.fontStyle.id)].id;
        const fontFamily = lsGetItem(lsKeys.fontFamily.id);
        // 弹幕透明度
        const fontOpacity = Math.round(lsGetItem(lsKeys.fontOpacity.id) * 255).toString(16).padStart(2, '0');
        // 时间轴偏移秒数
        const timelineOffset = lsGetItem(lsKeys.timelineOffset.id);
        const sourceUidReg = /\[(.*)\](.*)/;
        const showSourceIds = lsGetItem(lsKeys.showSource.id);
        // const removeEmojiEnable = lsGetItem(lsKeys.removeEmojiEnable.id);
        //const $xml = new DOMParser().parseFromString(string, 'text/xml')
        return $obj
            .map(($comment) => {
                const p = $comment.p;
                //if (p === null || $comment.childNodes[0] === undefined) return null;
                const values = p.split(',');
                const mode = { 6: 'ltr', 1: 'rtl', 5: 'top', 4: 'bottom' }[values[1]];
                if (!mode) return null;
                // 弹幕颜色+透明度
                const baseColor = Number(values[2]).toString(16).padStart(6, '0');
                const color = `${baseColor}${fontOpacity}`; // 生成8位十六进制颜色
                const shadowColor = baseColor === '000000' ? `#ffffff${fontOpacity}` : `#000000${fontOpacity}`;
                const sourceUidMatches = values[3].match(sourceUidReg);
                const sourceId = sourceUidMatches && sourceUidMatches[1] ? sourceUidMatches[1] : danmakuSource.DanDanPlay.id;
                const originalUserId = sourceUidMatches && sourceUidMatches[2] ? sourceUidMatches[2] : values[3];
                const cmt = {
                    text: $comment.m,
                    mode,
                    time: values[0] * 1 + timelineOffset,
                    style: getCommentStyle(color, shadowColor, fontStyle, fontWeight, fontSize, fontFamily),
                    // 以下为自定义属性
                    [showSource.cid.id]: $comment.cid,
                    [showSource.source.id]: sourceId,
                    [showSource.originalUserId.id]: originalUserId,
                };
                if (showSourceIds.length > 0) {
                    cmt.originalText = cmt.text;
                    cmt.text += showSourceIds.map(id => id === showSource.source.id ? `,[${cmt[id]}]` : ',' + cmt[id]).join('');
                }
                cmt.cuid = cmt[showSource.cid.id] + ',' + cmt[showSource.originalUserId.id];
                // if (removeEmojiEnable) {
                //     cmt.text = cmt.text.replace(emojiRegex, '');
                // }
                return cmt;
            })
            .filter((x) => x)
            .sort((a, b) => a.time - b.time);
    }

    function getCommentStyle(color, shadowColor, fontStyle, fontWeight, fontSize, fontFamily) {
        return {
            color: `#${color}`, // dom
            textShadow: `-1px -1px ${shadowColor}, -1px 1px ${shadowColor}, 1px -1px ${shadowColor}, 1px 1px ${shadowColor}`,

            font: `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`,
            fillStyle: `#${color}`, // canvas
            strokeStyle: shadowColor,
            lineWidth: 2.0,
        };
    }

    function toastByDanmaku(text, type) {
        text = toastPrefixes.system + text;
        const fontSize = parseFloat(getComputedStyle(getByClass(classes.videoOsdTitle))
            .fontSize.replace('px', '')) * 1.5;
        const color = styles.colors[type];
        const dandanplayMode = 5;
        const time = document.querySelector(mediaQueryStr).currentTime;
        const fontOpacity = 'ff';
        const colorStr = `000000${color.toString(16)}${fontOpacity}`.slice(-8);
        const mode = { 6: 'ltr', 1: 'rtl', 5: 'top', 4: 'bottom' }[dandanplayMode];
        const comment = {
            text,
            mode,
            time,
            style: {
                fontSize: `${fontSize}px`,
                color: `#${colorStr}`,
                textShadow:
                    colorStr === '00000' ? '-1px -1px #fff, -1px 1px #fff, 1px -1px #fff, 1px 1px #fff' : '-1px -1px #000, -1px 1px #000, 1px -1px #000, 1px 1px #000',

                font: `${fontSize}px sans-serif`,
                fillStyle: `#${colorStr}`,
                strokeStyle: colorStr === '000000' ? `#ffffff${fontOpacity}` : `#000000${fontOpacity}`,
                lineWidth: 2.0,
            }, // emit 无法添加自定义属性
        };
        window.ede.danmaku.emit(comment);
    }

    async function createDialog() {
        const ede = window.ede;
        if (!ede || ede.dialogOpening || (ede.dialogContainer && ede.dialogContainer.isConnected)) { return; }
        const dialogItemId = ede.activeLoadItemId || ede.itemId;
        const dialogGeneration = ++ede.dialogGeneration;
        ede.dialogOpening = true;
        let dialogClosedPromise = null;
        let dialogContainer = null;
        try {
            await require([
                'emby-select', 'emby-checkbox', 'emby-slider', 'emby-textarea', 'emby-collapse'
                , 'emby-button',
            ]);
            if (ede.dialogGeneration !== dialogGeneration) { throw createAbortError('设置窗口已失效'); }
            const html = `<div id="${eleIds.dialogContainer}"></div>`;
            dialogClosedPromise = embyDialog({ html, buttons: [{ name: '关闭' }] });
            if (dialogClosedPromise && typeof dialogClosedPromise.then === 'function') {
                dialogClosedPromise.then(() => cleanupDialogState(dialogContainer, dialogGeneration));
            }
            dialogContainer = await waitForElement('#' + eleIds.dialogContainer, null, 10000, check_interval, 'dialog');
            if (ede.dialogGeneration !== dialogGeneration || !dialogContainer.isConnected) {
                throw createAbortError('设置窗口已关闭');
            }
            ede.dialogContainer = dialogContainer;
            ede.dialogRoot = dialogContainer.closest
                ? (dialogContainer.closest('.' + classes.dialogContainer) || dialogContainer)
                : dialogContainer.parentNode;
            // DOM 骨架同步完成即可释放 opening；媒体元数据另行按 dialog token 补齐。
            afterEmbyDialogCreated(dialogContainer, dialogGeneration, dialogItemId);
            ede.dialogOpening = false;
        } catch (error) {
            if (!isAbortError(error)) { console.error('创建弹幕设置窗口失败:', error); }
            cleanupDialogState(dialogContainer, dialogGeneration);
        } finally {
            if (ede.dialogGeneration === dialogGeneration) { ede.dialogOpening = false; }
        }
    }

    function afterEmbyDialogCreated(dialogContainer, dialogGeneration, dialogItemId) {
        const runtimeEpisodeInfo = window.ede.episode_info || {};
        const currentEpisodeInfo = !runtimeEpisodeInfo.itemId
            || runtimeEpisodeInfo.itemId === dialogItemId ? runtimeEpisodeInfo : {};
        window.ede.searchDanmakuOpts = {
            animeId: currentEpisodeInfo.animeId || -1,
            animeName: currentEpisodeInfo.animeTitle || '',
            animeOriginalTitle: currentEpisodeInfo.animeOriginalTitle || '',
            seriesOrMovieId: currentEpisodeInfo.seriesOrMovieId || '',
            episode: currentEpisodeInfo.episodeIndex || 0,
            animes: [],
            metadataReady: false,
        };
        const dialogRoot = window.ede.dialogRoot || dialogContainer;
        let formDialogHeader = getByClass(classes.formDialogHeader, dialogRoot);
        const formDialogFooter = getByClass(classes.formDialogFooter, dialogRoot);
        formDialogHeader = formDialogHeader || dialogContainer;
        const tabsMenuContainer = document.createElement('div');
        tabsMenuContainer.className = classes.embyTabsMenu;
        tabsMenuContainer.append(embyTabs(danmakuTabOpts, danmakuTabOpts[0].id, 'id', 'name', (value) => {
            danmakuTabOpts.forEach(obj => {
                const elem = getById(obj.id, dialogContainer);
                if (elem) { elem.hidden = obj.id !== value.id; }
            });
        }));
        formDialogHeader.append(tabsMenuContainer);
        formDialogHeader.style = 'width: 100%; padding: 0; height: auto;';

        danmakuTabOpts.forEach((tab, index) => {
            const tabContainer = document.createElement('div');
            tabContainer.id = tab.id;
            tabContainer.style.textAlign = 'left';
            tabContainer.hidden = index != 0;
            dialogContainer.append(tabContainer);
            try {
                tab.buildMethod(tab.id);
            } catch (error) {
                console.error(error);
            }
        });
        if (formDialogFooter) {
            formDialogFooter.style.padding = '0.3em';
        }

        hydrateDialogMetadata(dialogContainer, dialogGeneration, dialogItemId);
    }

    async function hydrateDialogMetadata(dialogContainer, dialogGeneration, dialogItemId) {
        // 基本设置先可交互，媒体信息仅异步补齐手动匹配页。
        try {
            const itemInfoMap = await getMapByEmbyItemInfo(dialogItemId);
            const ede = window.ede;
            if (!ede || ede.dialogGeneration !== dialogGeneration
                || ede.dialogContainer !== dialogContainer || !dialogContainer.isConnected || !itemInfoMap
                || (dialogItemId && ede.activeLoadItemId && ede.activeLoadItemId !== dialogItemId)
            ) { return; }
            Object.assign(ede.searchDanmakuOpts, {
                _id_key: itemInfoMap._id_key,
                _season_key: itemInfoMap._season_key,
                _episode_key: itemInfoMap._episode_key,
                animeId: itemInfoMap.animeId,
                animeName: itemInfoMap.animeName,
                animeOriginalTitle: itemInfoMap.animeOriginalTitle || '',
                seriesOrMovieId: itemInfoMap.seriesOrMovieId,
                episode: (parseInt(itemInfoMap.episode) || 1) - 1,
                metadataReady: !!itemInfoMap._episode_key,
            });
            const searchInput = getById(eleIds.danmakuSearchName, dialogContainer);
            if (searchInput) { searchInput.value = itemInfoMap.animeName || ''; }
            const switchButton = getById(eleIds.danmakuSwitchEpisode, dialogContainer);
            const episodeSelect = getById(eleIds.danmakuEpisodeNumSelect, dialogContainer);
            if (switchButton && episodeSelect) { switchButton.disabled = !ede.searchDanmakuOpts.metadataReady; }
        } catch (error) {
            console.error('读取当前媒体信息失败,基础设置仍可使用:', error);
        }
    }

    function cleanupDialogState(dialogContainer, dialogGeneration) {
        const ede = window.ede;
        if (!ede) { return false; }
        if (dialogGeneration !== undefined && dialogGeneration !== ede.dialogGeneration) { return false; }
        if (dialogContainer && ede.dialogContainer && dialogContainer !== ede.dialogContainer) { return false; }
        cancelWaiters('dialog');
        cancelManualSearch(dialogContainer || ede.dialogContainer);
        if (ede.dialogLogUnsubscribe) {
            ede.dialogLogUnsubscribe();
            ede.dialogLogUnsubscribe = null;
        }
        ede.dialogGeneration += 1;
        ede.dialogContainer = null;
        ede.dialogRoot = null;
        ede.dialogOpening = false;
        return true;
    }

    function buildDanmakuSetting(containerId) {
        const container = getById(containerId);
        let template =  `
            <div style="display: flex; justify-content: center;">
                <div>
                    <div id="${eleIds.danmakuSwitchDiv}" style="margin-bottom: 0.2em;">
                        <label class="${classes.embyLabel}">${lsKeys.switch.name} </label>
                    </div>
                    <div style="${styles.embySlider}">
                        <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.filterLevel.name}: </label>
                        <div id="${eleIds.filterLevelDiv}" style="width: 15.5em; text-align: center;"></div>
                        <label style="${styles.embySliderLabel}"></label>
                    </div>
                    <div style="${styles.embySlider}">
                        <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.heightPercent.name}: </label>
                        <div id="${eleIds.heightPercentDiv}" style="width: 15.5em; text-align: center;"></div>
                        <label>
                            <label style="${styles.embySliderLabel}"></label>
                            <label>%</label>
                        </label>
                    </div>
                    <div style="${styles.embySlider}">
                        <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.fontSizeRate.name}: </label>
                        <div id="${eleIds.danmakuSizeDiv}" style="width: 15.5em; text-align: center;"></div>
                        <label>
                            <label style="${styles.embySliderLabel}"></label>
                            <label>倍</label>
                        </label>
                    </div>
                    <div style="${styles.embySlider}">
                        <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.fontOpacity.name}: </label>
                        <div id="${eleIds.danmakuOpacityDiv}" style="width: 15.5em; text-align: center;"></div>
                        <label style="${styles.embySliderLabel}"></label>
                    </div>
                    <div style="${styles.embySlider}">
                        <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.speed.name}: </label>
                        <div id="${eleIds.danmakuSpeedDiv}" style="width: 15.5em; text-align: center;"></div>
                        <label>
                            <label style="${styles.embySliderLabel}"></label>
                            <label>倍</label>
                        </label>
                    </div>
                    <div style="${styles.embySlider}">
                        <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.timelineOffset.name}: </label>
                        <div id="${eleIds.timelineOffsetDiv}" style="width: 15.5em; text-align: center;"></div>
                        <label style="${styles.embySliderLabel}"></label>
                    </div>
                    <div is="emby-collapse" title="弹幕字体样式" data-expanded="false">
                        <div class="${classes.collapseContentNav}">
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.fontWeight.name}: </label>
                                <div id="${eleIds.danmakuFontWeightDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label style="${styles.embySliderLabel}"></label>
                            </div>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.fontStyle.name}: </label>
                                <div id="${eleIds.danmakuFontStyleDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label style="${styles.embySliderLabel}"></label>
                            </div>
                            <div id="${eleIds.fontFamilyCtrl}" style="margin: 0.6em 0;"></div>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 5em;">${lsKeys.fontFamily.name}: </label>
                                <div id="${eleIds.fontFamilyDiv}" class="${classes.embySelectWrapper}"></div>
                                <label id="${eleIds.fontFamilyLabel}" style="width: 10em; margin-left: 1em;"></label>
                            </div>
                            <div style="max-width: 31.5em;">
                                <label class="${classes.embyLabel}" style="width: 5em;">弹幕外观: </label>
                                <div id="${eleIds.fontStylePreview}"
                                    class="flex justify-content-center"
                                    style="border: .08em solid gray;color: black;border-radius: .24em;padding: .5em;;background-color: #6a96bd;">
                                    简中/繁體/English/こんにちはウォルド/</br>
                                    ABC/abc/012/~!@<?>[]/《？》【】</br>
                                    ☆*: .｡. o(≧▽≦)o .｡.:*☆</br>
                                    emoji:😆👏🎈🍋🌞⁉️🎉</br>
                                </div>
                                <div class="${classes.embyFieldDesc}">
                                    这些设置会影响此设备上的弹幕外观,此处固定为 dom 引擎,
                                    canvas 引擎效果一样,此处不做切换展示,
                                    因为弹幕大小是根据播放页次标题动态计算的,此处不做参考,
                                    选择或输入的字体是否有效取决于设备本身的字体库,没有网络加载
                                </div>
                            </div>
                        </div>
                    </div>
                    <div id="${eleIds.settingsCtrl}" style="margin: 0.6em 0;"></div>
                    <textarea id="${eleIds.settingsText}" style="display: none;resize: vertical;width: 100%" rows="20"
                        is="emby-textarea" class="txtOverview emby-textarea"></textarea>
                </div>
            </div>
        `;
        container.innerHTML = template.trim();

        getById(eleIds.danmakuSwitchDiv, container).prepend(
            embyButton({ id: eleIds.danmakuSwitch, label: '弹幕开关'
                , iconKey: lsGetItem(lsKeys.switch.id) ? iconKeys.switch_on : iconKeys.switch_off
                , style: (lsGetItem(lsKeys.switch.id) ? 'color:#52b54b;' : '') + 'font-size:1.5em;padding:0;' }
                // , style: lsGetItem(lsKeys.switch.id) ? 'color:#52b54b;font-size:1.5em;padding:0;': 'font-size:1.5em;padding:0;'}
                , doDanmakuSwitch)
        );
        // 滑块
        getById(eleIds.filterLevelDiv, container).append(
            embySlider({ lsKey: lsKeys.filterLevel }, onSliderChange, onSliderChangeLabel)
        );
        getById(eleIds.heightPercentDiv, container).append(
            embySlider({ lsKey: lsKeys.heightPercent }, onSliderChange, onSliderChangeLabel)
        );
        getById(eleIds.danmakuSizeDiv, container).append(
            embySlider({ lsKey: lsKeys.fontSizeRate }, onSliderChange, onSliderChangeLabel)
        );
        getById(eleIds.danmakuOpacityDiv, container).append(
            embySlider({ lsKey: lsKeys.fontOpacity }, onSliderChange, onSliderChangeLabel
        )
        );
        getById(eleIds.danmakuSpeedDiv, container).append(
            embySlider({ lsKey: lsKeys.speed }, onSliderChange, onSliderChangeLabel)
        );
        // 弹幕时间轴偏移秒数
        const btnContainer = getById(eleIds.timelineOffsetDiv, container);
        const nextEle = btnContainer.nextElementSibling;
        const labelEle = nextEle.children.length > 0 ? nextEle.children[0] : nextEle;
        const timelineOffsetOpts = { lsKey: lsKeys.timelineOffset, labelEle };
        onSliderChangeLabel(lsGetItem(lsKeys.timelineOffset.id), timelineOffsetOpts);
        timeOffsetBtns.forEach(btn => {
            btnContainer.append(embyButton(btn, (e) => {
                if (e.target) {
                    let oldValue = lsGetItem(lsKeys.timelineOffset.id);
                    let newValue = oldValue + (parseFloat(e.target.getAttribute('valueOffset')) || 0);
                    // 如果 offset 为 0,则 newValue 应该设置为 0
                    if (newValue === oldValue) { newValue = 0; }
                    onSliderChange(newValue, timelineOffsetOpts);
                }
            }));
        });
        buildFontStyleSetting(container);
        // 配置 JSON 导入,导出
        buildSettingsBackup(container);
    }

    function buildSettingsBackup(container) {
        const settingsCtrlEle = getById(eleIds.settingsCtrl, container);
        settingsCtrlEle.append(
            embyButton({ label: '配置', iconKey: iconKeys.more }, (e) => {
                const xChecked = !e.target.xChecked;
                e.target.xChecked = xChecked;
                e.target.title = xChecked ? '关闭' : '配置';
                e.target.firstChild.innerHTML = xChecked ? iconKeys.close : iconKeys.more;
                const settingsTextEle = getById(eleIds.settingsText);
                settingsTextEle.style.display = xChecked ? '' : 'none';
                if (xChecked) { settingsTextEle.value = getSettingsJson(2); }
                [eleIds.settingReloadBtn, eleIds.settingsImportBtn].forEach(id => {
                    getById(id).style.display = xChecked ? '' : 'none';
                });
            })
        );
        settingsCtrlEle.append(
            embyButton({ id: eleIds.settingReloadBtn, label: '刷新', iconKey: iconKeys.refresh, style: 'display: none;' }
                , () => getById(eleIds.settingsText).value = getSettingsJson(2))
        );
        settingsCtrlEle.append(
            embyButton({ id: eleIds.settingsImportBtn, label: '应用', iconKey: iconKeys.done, style: 'display: none;' }, () => {
                // const settings = JSON.parse(getById(eleIds.settingsText).value);
                // lsBatchSet(Object.fromEntries(objectEntries(settings).map(([key, valueObj]) => [key, valueObj.value])));
                lsBatchSet(JSON.parse(getById(eleIds.settingsText).value));
                loadDanmaku(LOAD_TYPE.INIT);
                closeEmbyDialog();
            })
        );
    }

    function buildFontStyleSetting() {
        getById(eleIds.danmakuFontWeightDiv).append(
            embySlider({ lsKey: lsKeys.fontWeight }, onSliderChange, onSliderChangeLabel)
        );
        getById(eleIds.danmakuFontStyleDiv).append(
            embySlider({ lsKey: lsKeys.fontStyle }
            , (val, opts) => {
                opts.label = styles.fontStyles[val].id;
                onSliderChange(val, opts);
            }
            , (val, opts) => onSliderChangeLabel(styles.fontStyles[val].id, opts))
        );
        buildFontFamilySetting();
    }

    function buildFontFamilySetting() {
        const fontFamilyVal = lsGetItem(lsKeys.fontFamily.id);
        let availableFonts = [
            { family: lsKeys.fontFamily.defaultValue, fullName: lsKeys.fontFamily.defaultValue },
            { family: 'Consolas', fullName: 'Consolas' },
            { family: 'SimHei', fullName: '黑体' },
            { family: 'SimSun', fullName: '宋体' },
            { family: 'KaiTi', fullName: '楷体' },
            { family: 'Microsoft YaHei', fullName: '微软雅黑' },
        ];
        const selectedIndex = availableFonts.findIndex(f => f.family === fontFamilyVal);
        resetFontFamilyDiv(selectedIndex, availableFonts);
        buildFontFamilyCtrl();
    }

    function buildFontFamilyCtrl() {
        const fontFamilyCtrl = getById(eleIds.fontFamilyCtrl);
        fontFamilyCtrl.append(
            embyButton({ label: '切换手填', iconKey: iconKeys.edit, }, (e) => {
                const xChecked = !e.target.xChecked;
                e.target.xChecked = xChecked;
                e.target.title = xChecked ? '手填' : '选择';
                getById(eleIds.fontFamilySelect).style.display = xChecked ? 'none' : '';
                getById(eleIds.fontFamilyInput).style.display = xChecked ? '' : 'none';
                if (xChecked) {
                    getById(eleIds.fontFamilyLabel).innerHTML = '';
                }
            })
        );
        fontFamilyCtrl.append(
            embyButton({ label: '重置为默认', iconKey: iconKeys.refresh, }
                , () => {
                    if (lsCheckSet(lsKeys.fontFamily.id, lsKeys.fontFamily.defaultValue)) {
                        changeFontStylePreview();
                        onSliderChangeLabel(lsKeys.fontFamily.defaultValue, { labelId: eleIds.fontFamilyLabel });
                        getById(eleIds.fontFamilyInput).value = lsGetItem(lsKeys.fontFamily.id);
                        loadDanmaku(LOAD_TYPE.RELOAD);
                    }
                })
        );
    }

    function resetFontFamilyDiv(selectedIndexOrValue, opts) {
        const fontFamilyDiv = getById(eleIds.fontFamilyDiv);
        fontFamilyDiv.innerHTML = '';
        fontFamilyDiv.append(
            embySelect({ id: eleIds.fontFamilySelect, label: `${lsKeys.fontFamily.name}: `, }
                , selectedIndexOrValue, opts, 'family', 'family'
                , (value, index, option) => {
                    console.log('fontFamilyDivChange: ', value, index, option);
                    // loadLocalFont(option.family);
                    if (lsCheckSet(lsKeys.fontFamily.id, value)) {
                        changeFontStylePreview();
                        const labelVal = option.family !== option.fullName ? option.fullName : '';
                        onSliderChangeLabel(labelVal, { labelId: eleIds.fontFamilyLabel });
                        loadDanmaku(LOAD_TYPE.RELOAD);
                    }
                }, (e) => {
                    if ('queryLocalFonts' in window && opts.length <= 6) {
                        queryLocalFonts().then(fonts => {
                            opts = [...opts, ...fonts].reduce((acc, font) => {
                                if (!acc.some(f => f.family === font.family)) acc.push(font);
                                return acc;
                            }, []);
                            const fontFamilyVal = lsGetItem(lsKeys.fontFamily.id);
                            const selectedIndex = opts.findIndex(f => f.family === fontFamilyVal);
                            resetFontFamilyDiv(selectedIndex, opts);
                        }).catch(err => {
                            console.error(err);
                        });
                        console.info('queryLocalFonts 高级查询 API 可用,已补充字体列表');
                    }
                })
        );
        fontFamilyDiv.append(
            embyInput({ id: eleIds.fontFamilyInput, value: lsGetItem(lsKeys.fontFamily.id)
                , type: 'search', style: 'display: none;' }
                , (e) => {
                    const inputVal = getTargetInput(e).value.trim();
                    if (!inputVal) { return; }
                    if (lsCheckSet(lsKeys.fontFamily.id, inputVal)) {
                        changeFontStylePreview();
                        loadDanmaku(LOAD_TYPE.RELOAD);
                    }
                })
        );
        changeFontStylePreview();
        const fontFamilyOpt = opts.find(opt => opt.family === lsGetItem(lsKeys.fontFamily.id));
        const labelVal = fontFamilyOpt ? fontFamilyOpt.fullName : '';
        onSliderChangeLabel(labelVal, { labelId: eleIds.fontFamilyLabel });
    }

    // function fontCheck(family, callback) {
    //     document.fonts.ready.then(() => {
    //         if (document.fonts.check(`25px "${family}"`)) {
    //             console.log(`The font family "${family}" is now available`);
    //             callback(true);
    //         } else {
    //             console.log(`The font family "${family}" is not available`);
    //             callback(false);
    //         }
    //     });
    // }

    function loadLocalFont(family) {
        const font = new FontFace(family, `local("${family}")`);
        font.load().then(loadedFont => {
            document.fonts.add(loadedFont);
            console.log(`The local font "${family}" has been added under the name "${family}"`);
        }).catch(err => {
            console.error(`Failed to load or add the local font "${family}"`, err);
        });
    }

    function changeFontStylePreview() {
        const fontStylePreview = getById(eleIds.fontStylePreview);
        const fontWeight = lsGetItem(lsKeys.fontWeight.id);
        const fontStyle = styles.fontStyles[lsGetItem(lsKeys.fontStyle.id)].id;
        const fontFamily = lsGetItem(lsKeys.fontFamily.id);
        const fontOpacity = Math.round(lsGetItem(lsKeys.fontOpacity.id) * 255).toString(16).padStart(2, '0');
        const baseColor = Number(styles.colors.info).toString(16).padStart(6, '0');
        const color = `${baseColor}${fontOpacity}`;
        const shadowColor = baseColor === '000000' ? `#ffffff${fontOpacity}` : `#000000${fontOpacity}`;
        const fontSizeReferent = fontStylePreview.previousElementSibling;
        const fontSize  = parseFloat(getComputedStyle(fontSizeReferent).fontSize.replace('px', ''));
        const cmtStyle = getCommentStyle(color, shadowColor, fontStyle, fontWeight, fontSize, fontFamily);
        Object.assign(fontStylePreview.style, cmtStyle);
    }

    function buildSearchEpisode(containerId) {
        const container = getById(containerId);
        const episodeId = window.ede.episode_info ? window.ede.episode_info.episodeId : null;
        const comments = window.ede.danmuCache[episodeId] || [];
        let template = `
            <div>
                <div>
                    <label class="${classes.embyLabel}">标题: </label>
                    <div id="${eleIds.danmakuSearchNameDiv}" style="display: flex;"></div>
                </div>
                <div id="${eleIds.danmakuEpisodeFlag}" hidden>
                    <div style="display: flex;">
                        <div style="width: 80%;">
                            <label class="${classes.embyLabel}">媒体名: </label>
                            <div id="${eleIds.danmakuAnimeDiv}" class="${classes.embySelectWrapper}"></div>
                            <label class="${classes.embyLabel}">分集名: </label>
                            <div style="display: flex;">
                                <div id="${eleIds.danmakuEpisodeNumDiv}" style="max-width: 90%;" class="${classes.embySelectWrapper}"></div>
                                <div id="${eleIds.danmakuEpisodeLoad}"></div>
                            </div>
                        </div>
                        <div style="width: 20%; margin: 0 2%; text-align: center;">
                            <img id="${eleIds.searchImg}" style="width: 100%; height: auto;"
                                loading="lazy" decoding="async" draggable="false" class="coveredImage-noScale"></img>
                            <div id="${eleIds.searchApiSource}" class="${classes.embyFieldDesc}" style="margin-top: 0.5em;">
                                <!-- API来源将在这里显示 -->
                            </div>
                        </div>
                    </div>
                    </div>
                <div hidden>
                    <label class="${classes.embyLabel}" id="${eleIds.danmakuRemark}"></label>
                </div>
                <div>
                    <h4>匹配源</h4>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div id="${eleIds.currentMatchedDiv}">
                                <label class="${classes.embyLabel}">弹弹 play 总量: ${comments.length}</label>
                            </div>
                            <label class="${classes.embyLabel}">弹弹 play 附加的第三方 url: </label>
                        </div>
                        <button is="emby-button" type="button"
                            class="${classes.embyButtons.basic}" id="${eleIds.clearLocalMatchCacheBtn}">
                            清除本地匹配缓存
                        </button>
                    </div>
                    <div id="${eleIds.extUrlsDiv}"></div>
                </div>
                <div is="emby-collapse" title="附加弹幕">
                    <div class="${classes.collapseContentNav}">
                        <label class="${classes.embyLabel}">弹弹 play 支持解析的第三方 url: </label>
                        <div id="${eleIds.extCommentSearchDiv}" style="display: flex;"></div>
                        <div class="${classes.embyFieldDesc}">
                            原接口文档说明支持(如A/B/C站),自测另外支持[ 爱奇艺视频, 腾讯视频, 优酷视频, ],不支持[ 芒果 TV, ]
                        </div>
                        <div class="${classes.embyFieldDesc}">
                            仅[ 爱奇艺视频, ]需要注意网址后不能带 ? 的参数,其余网址带不带都可以
                        </div>
                        <div class="${classes.embyFieldDesc}">
                            详细网址示例: 弹弹 play PC 官方客户端 -> 添加更多弹幕 -> 查看支持解析的网址示例
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="服务端 Danmu 插件">
                    <div class="${classes.collapseContentNav}">
                        <div id="${eleIds.danmuPluginDiv}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList}"></div>
                    </div>
                </div>
                <div is="emby-collapse" title="API选择、自定义API配置">
                    <div class="${classes.collapseContentNav}">
                        <div id="${eleIds.apiCheckboxListDiv}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList} align-items: center;">
                            <!-- API 复选框将在这里创建 -->
                        </div>
                        <label class="${classes.embyLabel}">${lsKeys.apiPriority.name}: </label>
                        <div id="${eleIds.apiPriorityDiv}" style="margin: 1% 0;">
                            <!-- API 优先级列表将在这里创建 -->
                        </div>
                        <label class="${classes.embyLabel}">${lsKeys.customApiPrefix.name}: </label>
                        <div id="${eleIds.customApiPrefixInputDiv}" style="display: flex;">
                            <!-- 自定义API地址输入框将在这里创建 -->
                        </div>
                        <div class="${classes.embyFieldDesc}">
                            如需自定义弹幕API地址,请填写完整URL(如 https://api.example.com ),<br>留空则使用原生API
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.innerHTML = template.trim();
        buildSearchEpisodeEle();
        buildExtCommentDiv();
        buildDanmuPluginDiv();
        bindManualMatchButtons();
        buildCustomApiDiv();
    }

    function bindManualMatchButtons() {
        // 绑定清除本地匹配缓存按钮事件
        const btnClearCache = getById(eleIds.clearLocalMatchCacheBtn);
        if (btnClearCache) {
            btnClearCache.addEventListener('click', () => {
                const prefixesToClear = [
                    lsLocalKeys.animeEpisodePrefix,
                    lsLocalKeys.animeSeasonPrefix,
                    lsLocalKeys.animePrefix,
                    lsLocalKeys.bangumiEpInfoPrefix,
                    lsLocalKeys.bangumiMe,
                    lsLocalKeys.apiPrefix,
                ];
                lsBatchRemove(prefixesToClear);

                // 清除当前episode_info中的匹配信息
                if (window.ede.episode_info) {
                    window.ede.episode_info.episodeId = null;
                    window.ede.episode_info.animeId = null;
                    window.ede.episode_info.animeTitle = null;
                    window.ede.episode_info.episodeTitle = null;
                }

                // 清除搜索选项中的缓存数据
                if (window.ede.searchDanmakuOpts) {
                    window.ede.searchDanmakuOpts.animes = [];
                    window.ede.searchDanmakuOpts.episodes = [];
                }

                embyToast({ text: '本地匹配缓存已清除,包括animeId、episodeId等所有匹配信息' });
                loadDanmaku(LOAD_TYPE.REFRESH);
            });
        }
    }

    function buildSearchEpisodeEle() {
        const searchNameDiv = getById(eleIds.danmakuSearchNameDiv);
        searchNameDiv.append(embyInput({ id: eleIds.danmakuSearchName, value: window.ede.searchDanmakuOpts.animeName, type: 'search' }
            , doDanmakuSearchEpisode));
        searchNameDiv.append(embyButton({ id: eleIds.danmakuSearchBtn, label: '搜索', iconKey: iconKeys.search}, doDanmakuSearchEpisode));
        searchNameDiv.append(embyButton({ label: '切换[原]标题', iconKey: iconKeys.text_format }, doSearchTitleSwtich));
        getById(eleIds.danmakuEpisodeLoad).append(
            embyButton({ id: eleIds.danmakuSwitchEpisode, label: '加载弹幕', iconKey: iconKeys.done, disabled: true }, doDanmakuSwitchEpisode)
        );
        const currentMatchedDiv = getById(eleIds.currentMatchedDiv);
        currentMatchedDiv.append(
            embyButton({ label: '取消匹配/清空弹幕', iconKey: iconKeys.close }, (e) => {
                if (window.ede.episode_info && window.ede.episode_info.episodeId) {
                    window.ede.episode_info.episodeId = null;
                }
                if (window.ede.danmaku) {
                    createDanmaku([]);
                }
                currentMatchedDiv.querySelector('label').textContent = '弹弹 play 总量: 0';
            })
        );
    }

    function buildExtCommentDiv() {
        const extCommentSearchDiv = getById(eleIds.extCommentSearchDiv);
        buildExtUrlsDiv();
        extCommentSearchDiv.append(embyInput({ type: 'search', placeholder: 'http(s)://' }, onEnterExtComment));
        extCommentSearchDiv.append(embyButton({ label: '搜索', iconKey: iconKeys.search}, onEnterExtComment));
    }

    function buildExtUrlsDiv() {
        const episodeId = window.ede.episode_info ? window.ede.episode_info.episodeId : null;
        const comments = window.ede.danmuCache[episodeId] || [];
        const curExtCommentCache = window.ede.extCommentCache[window.ede.itemId];
        const allComments = comments.concat(...Object.values(curExtCommentCache || {}));
        const extUrlsDiv = getById(eleIds.extUrlsDiv);
        extUrlsDiv.innerHTML = '';
        curExtCommentCache && objectEntries(curExtCommentCache).forEach(([key, val]) => {
            const extUrlDiv = document.createElement('div');
            extUrlDiv.append(embyButton({ label: '清空此加载', iconKey: iconKeys.close }, (e) => {
                delete curExtCommentCache[key];
                e.target.parentNode.remove();
                createDanmaku(allComments.filter(c => c.fromUrl !== key));
            }));
            extUrlDiv.append(embyALink(key), document.createTextNode(` 总量: ${val.length}`));
            extUrlsDiv.append(extUrlDiv);
        });
    }

    function buildCustomApiDiv() {
        // API选择设置
        const apiCheckboxListDiv = getById(eleIds.apiCheckboxListDiv);
        // 官方API启用开关
        apiCheckboxListDiv.append(embyCheckbox({ label: lsKeys.useOfficialApi.name }, lsGetItem(lsKeys.useOfficialApi.id), (checked) => {
            lsSetItem(lsKeys.useOfficialApi.id, checked);
        }));
        // 自定义API启用开关
        apiCheckboxListDiv.append(embyCheckbox({ label: lsKeys.useCustomApi.name }, lsGetItem(lsKeys.useCustomApi.id), (checked) => {
            lsSetItem(lsKeys.useCustomApi.id, checked);
        }));

        // API优先级切换
        getById(eleIds.apiPriorityDiv).append(
            embyTabs(apiPriorityOpts, lsGetItem(lsKeys.apiPriority.id)[0], 'id', 'name', (value, tabIndex) => {
                const currentPriority = lsGetItem(lsKeys.apiPriority.id);
                const apiPriorityArr = apiPriorityOpts.map(opt => opt.id);
                const newPriority = currentPriority[0] === apiPriorityArr[1]
                    ? [apiPriorityArr[0], apiPriorityArr[1]]
                    : [apiPriorityArr[1], apiPriorityArr[0]];
                lsSetItem(lsKeys.apiPriority.id, newPriority);
                console.log('[API优先级] 切换为:', newPriority[0] === apiPriorityOpts[0].id ? apiPriorityOpts[0].name : apiPriorityOpts[1].name);
            })
        );

        // 添加自定义API地址输入框
        getById(eleIds.customApiPrefixInputDiv).append(
            embyInput({
                    id: 'customApiPrefixInput',
                    value: lsGetItem(lsKeys.customApiPrefix.id) || '',
                    type: 'search'
                }, null, (e) => {
                    // 失焦自动保存
                    const val = e.target.value.trim();
                    lsSetItem(lsKeys.customApiPrefix.id, val);
                    embyToast({ text: '自定义API地址已保存', secondaryText: val });
                })
        );
    }

    async function onEnterExtComment(e) {
        const extUrl = getTargetInput(e).value.trim();
        if (!extUrl.startsWith('http')) { return embyToast({ text: '输入的 url 应以 http 开头!' }); }
        addExtComments(extUrl);
    }

    async function addExtComments(extUrl, extComments) {
        const episode_info = window.ede.episode_info;
        const episodeId = episode_info ? episode_info.episodeId : null;
        const comments = window.ede.danmuCache[episodeId] || [];
        if (!extComments) {
            extComments = await fetchExtcommentActual(extUrl, comments);
        }
        if (extComments.length === 0) {
            return embyToast({ text: '附加弹幕不能为空!' });
        }
        const allComments = comments.concat(extComments);
        createDanmaku(allComments)
        .then(() => {
            const beforeLength = window.ede.commentsParsed.length - extComments.length;
            embyToast({ text: `此次附加总量: ${extComments.length}, 附加前总量: ${beforeLength}, 附加后总量: ${allComments.length}` });
            console.log(`附加弹幕就位, 附加前总量: ${beforeLength}`);
            buildExtUrlsDiv();
        })
        .catch(err => console.log(err));
    }

    function buildDanmuPluginDiv() {
        getById(eleIds.danmuPluginDiv).append(embyCheckbox(
            { label: lsKeys.useFetchPluginXml.name }, lsGetItem(lsKeys.useFetchPluginXml.id), (checked) => {
                lsSetItem(lsKeys.useFetchPluginXml.id, checked);
            }
        ));
        // getById(eleIds.danmuPluginDiv).append(embyCheckbox(
        //     { label: lsKeys.refreshPluginXml.name }, lsGetItem(lsKeys.refreshPluginXml.id), (checked) => {
        //         lsSetItem(lsKeys.refreshPluginXml.id, checked);
        //     }
        // ));
    }

    function buildCurrentDanmakuInfo(containerId) {
        const container = getById(containerId);
        if (!container) { return; }
        const { episodeTitle, animeId, animeTitle, apiName } = window.ede.episode_info || {};
        const loadSum = getDanmakuComments(window.ede).length;
        const downloadSum = window.ede.commentsParsed.length;
        let template = `
            <div style="display: flex;">
                <div id="${eleIds.posterImgDiv}"></div>
                <div>
                    <div>
                        <label class="${classes.embyLabel}">媒体名: </label>
                        <div class="${classes.embyFieldDesc}">${animeTitle}</div>
                    </div>
                    ${!episodeTitle ? '' :
                    `<div>
                        <label class="${classes.embyLabel}">章节名: </label>
                        <div class="${classes.embyFieldDesc}">${episodeTitle}</div>
                    </div>`}
                    ${!apiName ? '' :
                    `<div>
                        <label class="${classes.embyLabel}">来源: </label>
                    </div>
                    <div class="${classes.embyFieldDesc}">${apiName}</div>`}
                    <div>
                        <label class="${classes.embyLabel}">其它信息: </label>
                        <div class="${classes.embyFieldDesc}">
                            获取总数: ${downloadSum},
                            加载总数: ${loadSum},
                            被过滤数: ${downloadSum - loadSum}
                        </div>
                    </div>
                </div>
            </div>
            <div style="margin-top: 2%;">
                <label class="${classes.embyLabel}">${lsKeys.danmuList.name}: </label>
                <div id="${eleIds.danmuListDiv}" style="margin: 1% 0;"></div>
                <textarea id="${eleIds.danmuListText}" readOnly style="display: none;resize: vertical;width: 100%" rows="8"
                    is="emby-textarea" class="txtOverview emby-textarea"></textarea>
                <div class="${classes.embyFieldDesc}">列表展示格式为: [序号][分:秒] : 弹幕正文 [来源平台][用户ID][弹幕CID][模式]</div>
            </div>
            <div id="${eleIds.extInfoCtrlDiv}" style="margin: 0.6em 0;"></div>
            <div id="${eleIds.extInfoDiv}" hidden>
                <label class="${classes.embyLabel}">Bangumi 角色介绍: </label>
                <div style="${styles.embySlider + 'margin: 0.8em 0;'}">
                    <label class="${classes.embyLabel}" style="width:7em;">角色图片高度: </label>
                    <div id="${eleIds.characterImgHeihtDiv}" style="width: 36.5em; text-align: center;"></div>
                    <label>
                        <label id="${eleIds.characterImgHeihtLabel}" style="${styles.embySliderLabel}">auto</label>
                        <label>em</label>
                    </label>
                </div>
                <div id="${eleIds.charactersDiv}" style="display: flex; flex-wrap: wrap;"></div>
            </div>
        `;
        container.innerHTML = template.trim();
        if (animeId) {
            getById(eleIds.posterImgDiv, container).append(
                embyImgButton(embyImg(dandanplayApi.posterImg(animeId)), 'width: calc((var(--videoosd-tabs-height) - 3em) * (2 / 3)); margin-right: 1em;')
            );
        }
        buildDanmuListDiv(container);
        // 额外信息
        buildExtInfo(container);
    }

    function buildDanmuListDiv(container) {
        const { episodeId, } = window.ede.episode_info || {};
        const extCommentCache = window.ede.extCommentCache[window.ede.itemId] || {};
        const danmuListExts = Object.values(extCommentCache).map((value, index) => {
            return { id: `ext${index + 1}`, name: `附加${index + 1}`, onChange: () => danmakuParser(value) };
        });
        let danmuListTabOpts = danmuListOpts;
        if (danmuListExts.length > 0) {
            const dandanplayListOpt = { id: 'dandanplay', name: '弹弹 play', onChange: () => {
                const comments = window.ede.danmuCache[episodeId];
                return comments ? danmakuParser(comments) : [];
            } };
            danmuListTabOpts = danmuListTabOpts.concat(dandanplayListOpt).concat(danmuListExts);
        }
        getById(eleIds.danmuListDiv, container).append(
            embyTabs(danmuListTabOpts, lsKeys.danmuList.defaultValue, 'id', 'name', doDanmuListOptsChange)
        );
    }

    function buildExtInfo(container) {
        getById(eleIds.characterImgHeihtDiv, container).append(embySlider(
            { labelId: eleIds.characterImgHeihtLabel, value: '12', min: 12, max: 100, step: 1 }
            , (val, opts) => {
                if (val === '12') { val = 'auto'; }
                onSliderChangeLabel(val, opts);
                Array.from(getById(eleIds.charactersDiv).children)
                    .map(c => c.style.height = val === 'auto' ? val : val + 'em');
            }
        ));
        const extInfoCtrlDiv = getById(eleIds.extInfoCtrlDiv, container);
        extInfoCtrlDiv.append(
            embyButton({ label: '额外信息', iconKey: iconKeys.more }, (e) => {
                const xChecked = !e.target.xChecked;
                e.target.xChecked = xChecked;
                e.target.title = xChecked ? '关闭' : '额外信息';
                e.target.firstChild.innerHTML = xChecked ? iconKeys.close : iconKeys.more;
                const extInfoDiv = getById(eleIds.extInfoDiv);
                extInfoDiv.hidden = !xChecked;
                const charactersDiv = getById(eleIds.charactersDiv);
                if (charactersDiv.firstChild) { return; }
                const bangumiInfo = window.ede.bangumiInfo;
                if (bangumiInfo && bangumiInfo.characters
                    && bangumiInfo.animeId === window.ede.episode_info.animeId
                ) {
                    return renderBangumiCharacters(charactersDiv, bangumiInfo.characters);
                }
                let fetchedBangumiInfo = null;
                getEpisodeBangumiRel().then(info => {
                    fetchedBangumiInfo = info;
                    return fetchJson(bangumiApi.getCharacters(info.subjectId));
                }).then(characters => {
                    fetchedBangumiInfo.characters = characters;
                    renderBangumiCharacters(charactersDiv, characters);
                }).catch(error => {
                    console.error('加载 Bangumi 额外信息失败:', error);
                });
                function renderBangumiCharacters(container, characters) {
                    characters.map(c => {
                        const characterDiv = document.createElement('div');
                        characterDiv.style = 'width: 31%; display: flex; margin: .5em;';
                        let embyImgButtonInner = embyImg(c.images.large, 'object-position: top;');
                        if (!c.images.large) {
                            embyImgButtonInner = embyI(iconKeys.person, classes.cardImageIcon);
                        }
                        characterDiv.append(embyImgButton(embyImgButtonInner));
                        const characterRightDiv = document.createElement('div');
                        characterRightDiv.style.marginLeft = '.5em';
                        const characterNameDiv = document.createElement('div');
                        characterNameDiv.textContent = c.relation + ': ' + c.name;
                        characterRightDiv.append(characterNameDiv);
                        const characterCvDiv = document.createElement('div');
                        characterCvDiv.textContent = 'CV: ' + c.actors.map(a => a.name).join();
                        if (c.actors[0]) {
                            characterCvDiv.append(embyImgButton(embyImg(c.actors[0].images.large)));
                        }
                        characterRightDiv.append(characterCvDiv);
                        characterDiv.append(characterRightDiv);
                        container.append(characterDiv);
                    });
                }
            })
        );
    }

    function buildProSetting(containerId) {
        const container = getById(containerId);
        let template = `
            <div style="height: 30em;">
                <div is="emby-collapse" title="弹幕屏蔽" data-expanded="true">
                    <div class="${classes.collapseContentNav}">
                        <div id="${eleIds.danmakuTypeFilterDiv}" style="margin-bottom: 0.2em;">
                            <label class="${classes.embyLabel}">${lsKeys.typeFilter.name}: </label>
                        </div>
                        <div id="${eleIds.danmakuSourceFilterDiv}">
                            <label class="${classes.embyLabel}">${lsKeys.sourceFilter.name}: </label>
                        </div>
                        <div id="${eleIds.danmakuShowSourceDiv}">
                            <label class="${classes.embyLabel}">${lsKeys.showSource.name}: </label>
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="弹幕高级屏蔽">
                    <div class="${classes.collapseContentNav}">
                        <div>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 10em;">${lsKeys.autoFilterCount.name}: </label>
                                <div id="${eleIds.danmakuAutoFilterCountDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label style="${styles.embySliderLabel}">0</label>
                            </div>
                            <label class="${classes.embyLabel}">${lsKeys.mergeSimilarEnable.name}: </label>
                            <div id="${eleIds.danmakuFilterProDiv}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList}"></div>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 10em;">${lsKeys.mergeSimilarPercent.name}: </label>
                                <div id="${eleIds.mergeSimilarPercentDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label>
                                    <label style="${styles.embySliderLabel}"></label>
                                    <label>%</label>
                                </label>
                            </div>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 10em;">${lsKeys.mergeSimilarTime.name}: </label>
                                <div id="${eleIds.mergeSimilarTimeDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label style="${styles.embySliderLabel}">-1</label>
                            </div>
                        </div>
                        <div id="${eleIds.filterKeywordsDiv}" style="margin-bottom: 0.2em;">
                            <label class="${classes.embyLabel}">${lsKeys.filterKeywords.name}: </label>
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="额外设置">
                    <div class="${classes.collapseContentNav}" style="padding-top: 0.5em !important;">
                        <div id="${eleIds.extCheckboxDiv}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList}"></div>
                        <div id="${eleIds.danmakuChConverDiv}" style="margin-bottom: 0.2em;">
                            <label class="${classes.embyLabel}">${lsKeys.chConvert.name}: </label>
                        </div>
                        <div id="${eleIds.danmakuEngineDiv}" style="margin-bottom: 0.2em;">
                            <label class="${classes.embyLabel}">${lsKeys.engine.name}: </label>
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="播放界面设置">
                    <div class="${classes.collapseContentNav}">
                        <div id="${eleIds.osdCheckboxDiv}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList}"></div>
                        <div>
                            <div id="${eleIds.osdLineChartDiv}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList}"></div>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width: 12em;">${lsKeys.osdLineChartTime.name}: </label>
                                <div id="${eleIds.osdLineChartTimeDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label style="${styles.embySliderLabel}"></label>
                            </div>
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="播放设置">
                    <div class="${classes.collapseContentNav}">
                        <label class="${classes.embyLabel}">单次定时执行: </label>
                        <div id="${eleIds.timeoutCallbackTypeDiv}"></div>
                        <label class="${classes.embyLabel}">定时单位: </label>
                        <div id="${eleIds.timeoutCallbackUnitDiv}"></div>
                        <div style="${styles.embySlider + 'margin-top: 0.3em;'}">
                            <label class="${classes.embyLabel}" style="width:4em;">${lsKeys.timeoutCallbackValue.name}: </label>
                            <div id="${eleIds.timeoutCallbackDiv}" style="width: 15.5em; text-align: center;"></div>
                            <label id="${eleIds.timeoutCallbackLabel}" style="${styles.embySliderLabel}"></label>
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="Bangumi 设置">
                    <div class="${classes.collapseContentNav}" style="padding-top: 0.5em !important;">
                        <label id="${eleIds.bangumiEnableLabel}" class="${classes.embyLabel}"></label>
                        <div id="${eleIds.bangumiSettingsDiv}">
                            <div id="${eleIds.bangumiTokenInputDiv}" style="display: flex;" ></div>
                            <div id="${eleIds.bangumiTokenLabel}" class="${classes.embyFieldDesc}"></div>
                            <div class="${classes.embyFieldDesc}">
                                你可以在以下链接生成一个 Access Token
                            </div>
                            <div id="${eleIds.bangumiTokenLinkDiv}" style="padding-bottom: 0.5em;"></div>
                            <label class="${classes.embyLabel}">自动更新单章节收藏信息: </label>
                            <div style="${styles.embySlider}">
                                <label class="${classes.embyLabel}" style="width:4em;">${lsKeys.bangumiPostPercent.name}: </label>
                                <div id="${eleIds.bangumiPostPercentDiv}" style="width: 15.5em; text-align: center;"></div>
                                <label>
                                    <label style="${styles.embySliderLabel}"></label>
                                    <label>%</label>
                                </label>
                            </div>
                            <div class="${classes.embyFieldDesc}">
                                触发时机为正常停止播放,且播放进度超过设定百分比时;
                                同步的媒体信息为自动匹配而来,可在"弹幕信息"中查看;
                                自动匹配有误可"手动匹配",仍无法匹配可点击按钮X"取消匹配/清除弹幕",则此单章节不会同步;
                            </div>
                        </div>
                    </div>
                </div>
                <div is="emby-collapse" title="自定义接口地址">
                    <div id="${eleIds.customeUrlsDiv}" class="${classes.collapseContentNav}"></div>
                </div>
            </div>
        `;
        container.innerHTML = template.trim();
        buildDanmakuFilterSetting(container);
        buildExtSetting(container);
        buildOsdSetting();
        buildPlaySetting(container);
        buildBangumiSetting(container);
        buildCustomUrlSetting(container);
    }

    function buildDanmakuFilterSetting(container) {
        getById(eleIds.danmakuTypeFilterDiv, container).append(
            embyCheckboxList(null, eleIds.danmakuTypeFilterSelectName
                , lsGetItem(lsKeys.typeFilter.id), Object.values(danmakuTypeFilterOpts).filter(o => !o.hidden)
                , doDanmakuTypeFilterSelect)
        );
        getById(eleIds.danmakuSourceFilterDiv, container).append(
            embyCheckboxList(null, eleIds.danmakuSourceFilterSelectName
                , lsGetItem(lsKeys.sourceFilter.id), Object.values(danmakuSource), doDanmakuSourceFilterSelect)
        );
        getById(eleIds.danmakuShowSourceDiv, container).append(
            embyCheckboxList(null, eleIds.danmakuShowSourceSelectName
                , lsGetItem(lsKeys.showSource.id), Object.values(showSource), doDanmakuShowSourceSelect)
        );
        getById(eleIds.danmakuAutoFilterCountDiv).append(
            embySlider({ lsKey: lsKeys.autoFilterCount }, onSliderChange, onSliderChangeLabel)
        );
        // 合并相似弹幕
        getById(eleIds.danmakuFilterProDiv, container).append(
            embyCheckbox({ label: labels.enable }, lsGetItem(lsKeys.mergeSimilarEnable.id)
            , (checked) => {
                lsSetItem(lsKeys.mergeSimilarEnable.id, checked);
                loadDanmaku(LOAD_TYPE.RELOAD);
            }
        ));
        getById(eleIds.mergeSimilarPercentDiv).append(
            embySlider({ lsKey: lsKeys.mergeSimilarPercent }, onSliderChange, onSliderChangeLabel)
        );
        getById(eleIds.mergeSimilarTimeDiv).append(
            embySlider({ lsKey: lsKeys.mergeSimilarTime }, onSliderChange, onSliderChangeLabel)
        );
        // 屏蔽关键词
        const keywordsContainer = getById(eleIds.filterKeywordsDiv, container);
        const keywordsEnableDiv = keywordsContainer.appendChild(document.createElement('div'));
        const keywordsBtn = embyButton({ label: '加载关键词过滤', iconKey: iconKeys.done_disabled }, doDanmakuFilterKeywordsBtnClick);
        keywordsBtn.disabled = true;
        keywordsEnableDiv.setAttribute('style', 'display: flex; justify-content: space-between; align-items: center; width: 100%;');
        keywordsEnableDiv.append(embyCheckbox(
            { id: eleIds.filterKeywordsEnableId, label: labels.enable }
            , lsGetItem(lsKeys.filterKeywordsEnable.id), (flag) => updateFilterKeywordsBtn(keywordsBtn, flag
                , getById(eleIds.filterKeywordsId).value.trim()))
        );
        keywordsEnableDiv.appendChild(document.createElement('div')).appendChild(keywordsBtn);
        keywordsContainer.appendChild(document.createElement('div')).appendChild(
            embyTextarea({id: eleIds.filterKeywordsId, value: lsGetItem(lsKeys.filterKeywords.id)
                , style: 'width: 100%;margin-top: 0.2em;', rows: 8}, (event) => updateFilterKeywordsBtn(keywordsBtn
                , getById(eleIds.filterKeywordsEnableId).checked, event.target.value.trim()))
        );
        const label = document.createElement('label');
        label.innerText = `关键词/正则匹配过滤,支持过滤[正文,${Object.values(showSource).map(o => o.name).join()}],多个表达式用换行分隔`;
        label.className = classes.embyFieldDesc;
        keywordsContainer.appendChild(document.createElement('div')).appendChild(label);
    }

    function buildExtSetting(container) {
        // getById(eleIds.extCheckboxDiv, container).append(embyCheckbox(
        //     { label: lsKeys.removeEmojiEnable.name }, lsGetItem(lsKeys.removeEmojiEnable.id), (checked) => {
        //         lsSetItem(lsKeys.removeEmojiEnable.id, checked);
        //     }
        // ));
        getById(eleIds.danmakuChConverDiv, container).append(
            embyTabs(danmakuChConverOpts, window.ede.chConvert, 'id', 'name', doDanmakuChConverChange)
        );
        getById(eleIds.danmakuEngineDiv, container).append(
            embyTabs(danmakuEngineOpts, lsGetItem(lsKeys.engine.id), 'id', 'name', doDanmakuEngineSelect)
        );
    }

    function buildOsdSetting() {
        getById(eleIds.osdCheckboxDiv).append(embyCheckbox(
            { label: lsKeys.osdTitleEnable.name }, lsGetItem(lsKeys.osdTitleEnable.id), (checked) => {
                lsSetItem(lsKeys.osdTitleEnable.id, checked);
                const videoOsdContainer = document.querySelector(`${mediaContainerQueryStr} .videoOsdSecondaryText`);
                const videoOsdDanmakuTitle = getById(eleIds.videoOsdDanmakuTitle, videoOsdContainer);
                if (videoOsdDanmakuTitle) {
                    videoOsdDanmakuTitle.style.display = checked ? 'block' : 'none';
                } else if (checked) {
                    appendvideoOsdDanmakuInfo(getDanmakuComments(window.ede).length);
                }
            }
        ));
        getById(eleIds.osdCheckboxDiv).append(embyCheckbox(
            { label: lsKeys.osdHeaderClockEnable.name }, lsGetItem(lsKeys.osdHeaderClockEnable.id), (checked) => {
                lsSetItem(lsKeys.osdHeaderClockEnable.id, checked);
                checked ? addHeaderClock() : removeHeaderClock();
            }
        ));
        getById(eleIds.osdLineChartDiv).append(embyCheckbox(
            { label: lsKeys.osdLineChartEnable.name }, lsGetItem(lsKeys.osdLineChartEnable.id), (checked) => {
                lsSetItem(lsKeys.osdLineChartEnable.id, checked);
                const progressBarLineChart = getById(eleIds.progressBarLineChart);
                if (progressBarLineChart) {
                    progressBarLineChart.style.display = checked ? 'block' : 'none';
                } else if (checked) {
                    buildProgressBarChart(20);
                }
            }
        ));
        getById(eleIds.osdLineChartDiv).append(embyCheckbox(
            { label: lsKeys.osdLineChartSkipFilter.name }, lsGetItem(lsKeys.osdLineChartSkipFilter.id), (checked) => {
                lsSetItem(lsKeys.osdLineChartSkipFilter.id, checked);
                buildProgressBarChart(20);
            }
        ));
        getById(eleIds.osdLineChartTimeDiv).append(
            embySlider({ lsKey: lsKeys.osdLineChartTime, needReload: false }
                , (val, opts) => {
                    onSliderChange(val, opts);
                    if (lsGetItem(lsKeys.osdLineChartEnable.id)) {
                        buildProgressBarChart(20);
                    }
                }, onSliderChangeLabel)
        );
    }

    function buildPlaySetting(container) {
        const btnContainer = getById(eleIds.timeoutCallbackDiv, container);
        const timeoutCallbacktOpts = { labelId: eleIds.timeoutCallbackLabel, key: lsKeys.timeoutCallbackValue.id, needReload: false };
        onSliderChangeLabel(lsGetItem(lsKeys.timeoutCallbackValue.id), timeoutCallbacktOpts);
        timeOffsetBtns.forEach(btn => {
            btnContainer.append(embyButton(btn, (e) => {
                if (e.target) {
                    let oldValue = lsGetItem(lsKeys.timeoutCallbackValue.id);
                    let newValue = oldValue + (parseFloat(e.target.getAttribute('valueOffset')) || 0);
                    if (newValue === oldValue || newValue < 0) { newValue = 0; }
                    onSliderChange(newValue, timeoutCallbacktOpts);
                }
            }));
        });
        getById(eleIds.timeoutCallbackUnitDiv, container).append(
            embyTabs(timeoutCallbackUnitOpts, lsGetItem(lsKeys.timeoutCallbackUnit.id), 'id', 'name', (value, index) => {
                lsSetItem(lsKeys.timeoutCallbackUnit.id, index);
            })
        );
        getById(eleIds.timeoutCallbackTypeDiv, container).append(
            embyTabs(timeoutCallbackTypeOpts, timeoutCallbackTypeOpts[0].id, 'id', 'name', (value) => {
                const unitObj = timeoutCallbackUnitOpts[lsGetItem(lsKeys.timeoutCallbackUnit.id)];
                value.onChange(lsGetItem(lsKeys.timeoutCallbackValue.id) * unitObj.msRate);
            })
        );
    }

    function buildBangumiSetting(container) {
        const bangumiSettingsDiv = getById(eleIds.bangumiSettingsDiv, container);
        const bangumiEnable = lsGetItem(lsKeys.bangumiEnable.id);
        bangumiSettingsDiv.hidden = !bangumiEnable;
        const bangumiEnableLabel = getById(eleIds.bangumiEnableLabel, container);
        bangumiEnableLabel.append(embyCheckbox(
            { label: lsKeys.bangumiEnable.name }, bangumiEnable, (checked) => {
                lsSetItem(lsKeys.bangumiEnable.id, checked);
                bangumiSettingsDiv.hidden = !checked;
            }
        ));
        const bangumiTokenInputDiv = getById(eleIds.bangumiTokenInputDiv, container);
        bangumiTokenInputDiv.append(embyInput(
            { id: eleIds.bangumiTokenInput, type: 'password', value: lsGetItem(lsKeys.bangumiToken.id) }, onEnterBangumiToken
        ));
        bangumiTokenInputDiv.append(embyButton({ label: '校验', iconKey: iconKeys.check}, onEnterBangumiToken));
        getById(eleIds.bangumiPostPercentDiv, container).append(embySlider(
            { lsKey: lsKeys.bangumiPostPercent, needReload: false }
            , (val, opts) => { onSliderChange(val, opts) }, onSliderChangeLabel
        ));
        const bangumiTokenLinkDiv = getById(eleIds.bangumiTokenLinkDiv, container);
        bangumiTokenLinkDiv.append(embyALink(bangumiApi.accessTokenUrl, bangumiApi.accessTokenUrl));
    }

    function onEnterBangumiToken(e) {
        const bangumiToken = getById(eleIds.bangumiTokenInput).value.trim();
        lsSetItem(lsKeys.bangumiToken.id, bangumiToken);
        const label = getById(eleIds.bangumiTokenLabel);
        fetchBangumiApiGetMe(bangumiToken).then(res => {
            label.innerText = 'Bangumi Token 验证成功';
            label.style.color = 'green';
        }).catch(error => {
            label.innerText = 'Bangumi Token 验证失败';
            label.style.color = 'red';
            throw error;
        });
    }

    async function fetchBangumiApiGetMe(bangumiToken) {
        try {
            const res = await fetchJson(bangumiApi.getMe(), { token: bangumiToken });
            console.log('Bangumi Token 验证成功', res);
            localStorage.setItem(lsLocalKeys.bangumiMe, JSON.stringify(res));
            return res;
        } catch (error) {
            console.error('Bangumi Token 验证失败', error);
            throw error;
        }
    }

    function buildCustomUrlSetting(container) {
        const getTemplate = (obj) => `
            <label class="${classes.embyLabel}">${obj.lsKey.name}(${obj.msg1}): </label>
            <div id="${obj.divId}" style="display: flex;" ></div>
            <div class="${classes.embyFieldDesc}">${obj.msg2 ? obj.msg2 : ''}</div>
        `;
        customeUrl.mapping.map(obj => { getById(eleIds.customeUrlsDiv, container).innerHTML += getTemplate(obj); return obj; })
        .map(obj => {
            const inputDiv = getById(obj.divId, container);
            const onEnter = (e) => {
                const target = getTargetInput(e);
                let value = target.value.trim();
                if (!value) {
                    value = obj.lsKey.defaultValue;
                    target.value = value;
                }
                lsSetItem(obj.lsKey.id, value);
                obj.rewrite(value);
            };
            inputDiv.append(embyInput({ type: 'search', value: lsGetItem(obj.lsKey.id) }, onEnter));
            inputDiv.append(embyButton({ label: '确认', iconKey: iconKeys.check }, onEnter));
        });
    }

    function buildAbout(containerId) {
        const container = getById(containerId);
        if (!container) { return; }
        const template = `
            <div style="height: 30em;">
                <div id="${eleIds.consoleLogCtrl}"></div>
                <div id="${eleIds.consoleLogInfo}">
                    <textarea id="${eleIds.consoleLogText}" readOnly style="resize: vertical;margin-top: 0.6em;"
                        rows="12" is="emby-textarea" class="txtOverview emby-textarea"></textarea>
                    <textarea id="${eleIds.consoleLogTextInput}" hidden style="resize: vertical;"
                        rows="1" is="emby-textarea" class="txtOverview emby-textarea"></textarea>
                </div>
                <div class="${classes.embyFieldDesc}">注意开启后原本控制台中调用方信息将被覆盖,不使用请保持关闭状态</div>
                <div id="${eleIds.consoleLogCtrl}"></div>
                <div is="emby-collapse" title="开发者选项">
                    <div class="${classes.collapseContentNav}">
                        <label class="${classes.embyLabel}">调试开关: </label>
                        <div id="${eleIds.debugCheckbox}" class="${classes.embyCheckboxList}" style="${styles.embyCheckboxList}"></div>
                        <label class="${classes.embyLabel}">调试按钮: </label>
                        <div id="${eleIds.debugButton}"></div>
                    </div>
                </div>
                <div is="emby-collapse" title="开放源代码许可" data-expanded="true" style="margin-top: 0.6em;">
                    <div id="${eleIds.openSourceLicenseDiv}" class="${classes.collapseContentNav}" style="display: flex; flex-direction: column;"></div>
                </div>
            </div>
        `;
        container.innerHTML = template.trim();
        buildConsoleLog(container);
        buildDebugCheckbox(container);
        buildDebugButton(container);
        buildOpenSourceLicense(container);
    }

    function buildConsoleLog(container) {
        const consoleLogEnable = lsGetItem(lsKeys.consoleLogEnable.id);
        getById(eleIds.consoleLogInfo, container).style.display = consoleLogEnable ? '' : 'none';
        const consoleLogCtrlEle = getById(eleIds.consoleLogCtrl, container);
        consoleLogCtrlEle.append(embyCheckbox({ label: lsKeys.consoleLogEnable.name }, consoleLogEnable
            , (checked) => doConsoleLogChange(checked, container)));
        const consoleLogCountLabel = document.createElement('label');
        consoleLogCountLabel.id = eleIds.consoleLogCountLabel;
        consoleLogCtrlEle.append(
            embyButton({ label: '清空', iconKey: iconKeys.block }, () => {
                getById(eleIds.consoleLogText, container).value = '';
                getById(eleIds.consoleLogCountLabel, container).innerHTML = '';
                if (window.ede.appLogAspect) { window.ede.appLogAspect.clearValue(); }
            })
            , consoleLogCountLabel
        );
        if (consoleLogEnable) { doConsoleLogChange(true, container); }
        const consoleLogTextInput = getById(eleIds.consoleLogTextInput, container);
        consoleLogTextInput.style.display = consoleLogEnable && lsGetItem(lsKeys.quickDebugOn.id) ? '' : 'none';
        consoleLogTextInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const inputVal = e.target.value.trim();
                console.log('输入内容为: \n', inputVal);
                eval(inputVal);
                e.target.value = '';
            }
        });
    }

    function buildDebugCheckbox(container) {
        const debugWrapper = getById(eleIds.debugCheckbox, container);
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugShowDanmakuWrapper.name }
            , lsGetItem(lsKeys.debugShowDanmakuWrapper.id), (checked) => {
                lsSetItem(lsKeys.debugShowDanmakuWrapper.id, checked);
                const wrapper = getById(eleIds.danmakuWrapper);
                wrapper.style.backgroundColor = checked ? styles.colors.highlight : '';
                if (!checked) { return; }
                console.log(`弹幕容器(#${eleIds.danmakuWrapper})宽高像素:`, wrapper.offsetWidth, wrapper.offsetHeight);
                const stage = wrapper.firstChild;
                console.log(`实际舞台(${stage.tagName})宽高像素:`, stage.offsetWidth, stage.offsetHeight);
            }
        ));
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugShowDanmakuCtrWrapper.name }
            , lsGetItem(lsKeys.debugShowDanmakuCtrWrapper.id), (checked) => {
                lsSetItem(lsKeys.debugShowDanmakuCtrWrapper.id, checked);
                const wrapper = getById(eleIds.danmakuCtr);
                wrapper.style.backgroundColor = checked ? styles.colors.highlight : '';
                if (!checked) { return; }
                console.log(`按钮容器(#${eleIds.danmakuCtr})宽高像素:`, wrapper.offsetWidth, wrapper.offsetHeight);
            }
        ));
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugReverseDanmu.name }
            , lsGetItem(lsKeys.debugReverseDanmu.id), (checked) => {
                lsSetItem(lsKeys.debugReverseDanmu.id, checked);
                // const comments = window.ede.danmuCache[window.ede.episode_info.episodeId];
                const comments = window.ede.commentsOriginal;
                comments.map(c => {
                    const values = c.p.split(',');
                    values[1]= { '6': '1', '1': '6', '5': '4', '4': '5' }[values[1]];
                    c.p = values.join();
                });
                console.log('已' + lsKeys.debugReverseDanmu.name);
                createDanmaku(comments);
            }
        ));
        const toggleDanmuColor = (checked, lsKey, colorFn) => {
            lsSetItem(lsKey.id, checked);
            let comments = window.ede.commentsOriginal;
            if (checked) {
                window.ede._oriComments = structuredClone(comments);
                comments = comments.map(c => {
                    const values = c.p.split(',');
                    values[2] = colorFn();
                    return { ...c, p: values.join() };
                });
                console.log('已' + lsKey.name);
            } else {
                comments = window.ede._oriComments;
                window.ede.commentsOriginal = comments;
                console.log('已还原' + lsKey.name);
            }
            createDanmaku(comments);
        };
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugRandomDanmuColor.name }
            , lsGetItem(lsKeys.debugRandomDanmuColor.id), (checked) => {
                toggleDanmuColor(checked, lsKeys.debugRandomDanmuColor
                    , () => parseInt(Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'), 16));
            }
        ));
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugForceDanmuWhite.name }
            , lsGetItem(lsKeys.debugForceDanmuWhite.id), (checked) => {
                toggleDanmuColor(checked, lsKeys.debugForceDanmuWhite
                    , () => parseInt(styles.colors.info.toString(16).padStart(6, '0'), 16));
            }
        ));
        const toggleTopBottomToScroll = (checked, lsKey) => {
            lsSetItem(lsKey.id, checked);
            let comments = window.ede.commentsOriginal;
            if (checked) {
                window.ede._oriComments = structuredClone(comments);
                comments = comments.map(c => {
                    const values = c.p.split(',');
                    if (values[1] === '4' || values[1] === '5') {
                        values[1] = '1'; // 改为从右往左滚动
                    }
                    return { ...c, p: values.join() };
                });
                console.log('已' + lsKey.name);
            } else {
                comments = window.ede._oriComments;
                window.ede.commentsOriginal = comments;
                console.log('已还原' + lsKey.name);
            }
            createDanmaku(comments);
        };
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugTopBottomToScroll.name }
            , lsGetItem(lsKeys.debugTopBottomToScroll.id), (checked) => {
                toggleTopBottomToScroll(checked, lsKeys.debugTopBottomToScroll);
            }
        ));
        // debugWrapper.append(embyCheckbox({ label: lsKeys.debugGenerateLarge.name }, lsGetItem(lsKeys.debugGenerateLarge.id), (checked) => {
        //     lsSetItem(lsKeys.debugGenerateLarge.id, checked);
        //     let intervalId;
        //     if (checked) {
        //         intervalId = setInterval(() => {
        //             document.childNodes.forEach(node => {
        //                 toastByDanmaku(node.type + ' : class : ' + node.className, 'info');
        //             });
        //         }, check_interval)
        //         window.ede.destroyIntervalIds.push(intervalId);
        //     } else {
        //         clearInterval(intervalId);
        //     }
        // }));
        const dialogContainer = document.querySelector('.' + classes.dialogContainer);
        const centeredDialog = dialogContainer.firstChild;
        // lsKeys.debugDialogHyalinize
        const isExist1 = dialogContainer.classList.contains(classes.dialogBackdropOpened);
        const isExist2 = centeredDialog.classList.contains(classes.dialogBlur);
        const debugDialogHyalinizeOnChange = (checked) => {
            lsSetItem(lsKeys.debugDialogHyalinize.id, checked);
            if (checked) {
                centeredDialog.classList.remove(classes.dialog);
                isExist1 && dialogContainer.classList.remove(classes.dialogBackdropOpened);
                isExist2 && centeredDialog.classList.remove(classes.dialogBlur);
            } else {
                centeredDialog.classList.add(classes.dialog);
                // 跳过魔改版客户端上已经被移除的 css
                isExist1 && dialogContainer.classList.add(classes.dialogBackdropOpened);
                isExist2 && centeredDialog.classList.add(classes.dialogBlur);
            }
        }
        const debugDialogHyalinizeChecked = lsGetItem(lsKeys.debugDialogHyalinize.id);
        debugDialogHyalinizeOnChange(debugDialogHyalinizeChecked);
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugDialogHyalinize.name }
            , debugDialogHyalinizeChecked, debugDialogHyalinizeOnChange)
        );
        // lsKeys.debugDialogWindow
        const isExist3 = centeredDialog.classList.contains(classes.dialogFullscreen);
        const isExist4 = centeredDialog.classList.contains(classes.dialogFullscreenLowres);
        const debugDialogWindowOnChange = (checked) => {
            lsSetItem(lsKeys.debugDialogWindow.id, checked);
            isExist3 && centeredDialog.classList.toggle(classes.dialogFullscreen, !checked);
            isExist4 && centeredDialog.classList.toggle(classes.dialogFullscreenLowres, !checked);
        }
        const debugDialogWindowChecked = lsGetItem(lsKeys.debugDialogWindow.id);
        debugDialogWindowOnChange(debugDialogWindowChecked);
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugDialogWindow.name }
            , debugDialogWindowChecked, debugDialogWindowOnChange)
        );
        // lsKeys.debugDialogRight
        const debugDialogRightOnChange = (checked) => {
            lsSetItem(lsKeys.debugDialogRight.id, checked);
            dialogContainer.classList.toggle(classes.dialogBackdropOpened, !checked);
            centeredDialog.style = checked ? styles.rightLayout : '';
            if (checked) {
                isExist3 && centeredDialog.classList.remove(classes.dialogFullscreen);
                isExist4 && centeredDialog.classList.remove(classes.dialogFullscreenLowres, !checked);
            }
        }
        const debugDialogRightChecked = lsGetItem(lsKeys.debugDialogRight.id);
        debugDialogRightOnChange(debugDialogRightChecked);
        debugWrapper.append(embyCheckbox({ label: lsKeys.debugDialogRight.name }
            , debugDialogRightChecked, debugDialogRightOnChange)
        );
        // lsKeys.debugTabIframeEnable
        if (lsGetItem(lsKeys.quickDebugOn.id)) { // @deprecated 已废弃,因跨域无法登录网站,无太大意义
            debugWrapper.append(embyCheckbox({ label: lsKeys.debugTabIframeEnable.name }
                , false, (checked) => {
                    getById(tabIframeId + 'Btn').style.display = checked ? '' : 'none';
                }
            ));
        }
        // lsKeys.debugH5VideoAdapterEnable
        const h5VideoAdapter = getById(eleIds.h5VideoAdapter);
        if (h5VideoAdapter) {
            debugWrapper.append(embyCheckbox({ label: lsKeys.debugH5VideoAdapterEnable.name }
                , lsGetItem(lsKeys.debugH5VideoAdapterEnable.id), (checked) => {
                    lsSetItem(lsKeys.debugH5VideoAdapterEnable.id, checked);
                    h5VideoAdapter.style.display = checked ? '' : 'none';
                    h5VideoAdapter.style.backgroundColor = checked ? styles.colors.highlight : '';
                }
            ));
        }
        // lsKeys.debugDanmuAnywhereEnable
        if (lsGetItem(lsKeys.quickDebugOn.id)) { 
            debugWrapper.append(embyCheckbox({ label: lsKeys.debugDanmuAnywhereEnable.name }
                , false, (checked) => {
                    if (checked) {
                        const bodyEle = document.body;
                        const media = document.createElement('video');
                        media.id = 'test-media';
                        const containerEle = document.createElement('div');
                        containerEle.id = 'test-media-container';
                        containerEle.className = mediaContainerQueryStr.replace('.', '');
                        containerEle.style.position = 'fixed';
                        containerEle.style.zIndex = '255';
                        containerEle.prepend(media);
                        bodyEle.prepend(containerEle);
                        media.play();
                        setInterval(() => {
                            media.currentTime += 100 / 1e3;
                            media.dispatchEvent(new Event('timeupdate'));
                        }, 100);
                        createDanmaku(generateRandomDanmu(50000, 600))
                            .then(() => {
                                console.log('弹幕就位');
                            })
                            .catch((err) => {
                                console.log(err);
                            });
                    } else {
                        if (window.ede.danmaku) {
                            window.ede.danmaku.destroy();
                            window.ede.danmaku = null;
                        }
                        getById('test-media-container')?.remove();
                    }
                }
            ));
        }
    }

    function generateRandomDanmu(count, duration) {
        count = count || 10000;
        duration = duration || 600;
        const comments = [];
        const modes = [1, 4, 5, 6]; // 1=rtl, 6=ltr, 5=top, 4=bottom
        for (let i = 0; i < count; i++) {
            const time = parseFloat((Math.random() * duration).toFixed(2));
            const mode = modes[Math.floor(Math.random() * modes.length)];
            const color = Math.floor(Math.random() * 16777216); 
            const p = time + ',' + mode + ',' + color + ',0';
            const cid = 1000000000 + i;
            comments.push({
                cid: cid,
                p: p,
                m: '这是第' + (i + 1) + '条弹幕'
            });
        }
        return comments;
    }

    function buildDebugButton(container) {
        const debugWrapper = getById(eleIds.debugButton, container);
        debugWrapper.append(embyButton({ label: '打印环境信息', style: 'margin: 0.3em;' }, () => {
            require(['browser'], (browser) => {
                console.log('Emby 内部自身判断: ', browser);
            });
            console.log('Emby appName: ', ApiClient.appName());
            console.log('Emby appVersion: ', ApiClient.appVersion());
        }));
        debugWrapper.append(embyButton({ label: '打印弹幕引擎信息', style: 'margin: 0.3em;' }, () => {
            const msg = `弹幕引擎是否存在: ${!!window.Danmaku}, 弹幕引擎是否实例化成功: ${!!window.ede.danmaku}`;
            console.log(msg);
            embyToast({ text: msg });
        }));
        debugWrapper.append(embyButton({ label: '打印视频加载方', style: 'margin: 0.3em;' }, () => {
            const _media = document.querySelector(mediaQueryStr);
            if (!_media) { return console.error('严重错误,页面中依旧不存在 <video> 标签') }
            if (_media.currentTime < 1) { console.error('严重错误,<video> 的 currentTime < 1') }
            if (!_media.id) {
                console.log('视频加载方为 Web 端 <video> 标签:', _media.parentNode.outerHTML);
            } else {
                console.log('当前 <video> 标签为虚拟适配器:', _media.outerHTML);
                const _embed = document.querySelector('embed');
                if (_embed) {
                    console.log('视频加载方为 <embed> 标签占位的 Native 播放器:', _embed.parentNode.outerHTML);
                } else {
                    console.log('视频加载方为无占位标签的 Native 播放器,无信息');
                }
            }
        }));
        // debugWrapper.append(embyButton({ label: '清空章节引用缓存', class: classes.embyButtons.submit, style: 'margin: 0.3em;' }, () => {
        //     lsBatchRemove([lsLocalKeys.animeEpisodePrefix, lsLocalKeys.bangumiEpInfoPrefix]);
        //     console.log('已清空章节引用缓存');
        //     embyToast({ text: '已清空章节引用缓存' });
        // }));
        debugWrapper.append(embyButton({ label: '重置设置', class: classes.embyButtons.submit, style: 'margin: 0.3em;' }, () => {
            settingsReset();
            console.log(`已重置设置, 跳过了 ${lsKeys.filterKeywords.name} 重置`);
            embyToast({ text: `已重置设置, 跳过了 ${lsKeys.filterKeywords.name} 重置` });
            loadDanmaku(LOAD_TYPE.INIT);
            closeEmbyDialog();
        }));
    }

    function buildOpenSourceLicense(container) {
        const openSourceWrapper = getById(eleIds.openSourceLicenseDiv, container);
        objectEntries(openSourceLicense).map(([key, val]) => {
            openSourceWrapper.append(embyALink(val.url, [key, val.name, val.version, val.license].join(' : ')));
        });
    }

    /**
     * @deprecated 已废弃,无法登录网站,无太大意义
     */
    function buildIframe(containerId) {
        const container = getById(containerId);
        const template = `
            <div>
                <div class="${classes.embyFieldDesc}">注意内嵌网页不支持控制器输入,且被禁止内嵌(CSP)的网页无法显示,且跨域无法登录</div>
                <div style="${styles.embySlider + 'margin: 0.8em 0;'}">
                    <label class="${classes.embyLabel}" style="width: 5em;">网页高度: </label>
                    <div id="${eleIds.tabIframeHeightDiv}" style="width: 40.5em; text-align: center;"></div>
                    <label>
                        <label id="${eleIds.tabIframeHeightLabel}" style="${styles.embySliderLabel}">auto</label>
                        <label>em</label>
                    </label>
                </div>
                <div id="${eleIds.tabIframeCtrlDiv}"></div>
                <div id="${eleIds.tabIframeSrcInputDiv}" style="display: flex; margin-top: 0.6em;"></div>
                <iframe id="${eleIds.tabIframe}" style="border: 0;width: 100%;" src=""></iframe>
            </div>
        `;
        container.innerHTML = template.trim();
        getById(eleIds.tabIframeHeightDiv, container).append(embySlider(
            { labelId: eleIds.tabIframeHeightLabel, value: '29', min: 28, max: 100, step: 1 }
            , (val, opts) => {
                if (val === '28') { val = 'auto'; }
                onSliderChangeLabel(val, opts);
                getById(eleIds.tabIframe).style.height = val === 'auto' ? val : val + 'em';
            }
        ));
        getById(eleIds.tabIframeSrcInputDiv, container).append(embyInput(
            { type: 'search', value: window.ede.bangumiInfo ? window.ede.bangumiInfo.bangumiUrl : '' }
            , (e) => { getById(eleIds.tabIframe).src = e.target.value.trim(); }
        ));
    }

    function appendvideoOsdDanmakuInfo(loadSum) {
        if (!lsGetItem(lsKeys.osdTitleEnable.id)) {
            return;
        }
        const episode_info = window.ede.episode_info || {};
        const { episodeId, animeTitle, episodeTitle } = episode_info;
        const videoOsdContainer = document.querySelector(`${mediaContainerQueryStr} .videoOsdSecondaryText`);
        let videoOsdDanmakuTitle = getById(eleIds.videoOsdDanmakuTitle, videoOsdContainer);
        if (!videoOsdDanmakuTitle) {
            videoOsdDanmakuTitle = document.createElement('h3');
            videoOsdDanmakuTitle.id = eleIds.videoOsdDanmakuTitle;
            videoOsdDanmakuTitle.classList.add(classes.videoOsdTitle);
            videoOsdDanmakuTitle.style = 'margin-left: auto; white-space: pre-wrap; word-break: break-word; overflow-wrap: break-word; position: absolute; right: 0px; bottom: 0px; pointer-events: none;';
        }
        let text = '弹幕：';
        if (episodeId) {
            text += `${animeTitle} - ${episodeTitle} - ${loadSum}条`;
        } else {
            text += `未匹配`;
        }
        videoOsdDanmakuTitle.innerText = text;
        if (videoOsdContainer) {
            videoOsdContainer.append(videoOsdDanmakuTitle);
        }
    }

    function toggleSettingBtn2Header() {
        const targetBtn = getById(eleIds.danmakuSettingBtnDebug);
        if (targetBtn) {
            targetBtn.remove();
            return false;
        }
        const opt = mediaBtnOpts[1];
        opt.id = eleIds.danmakuSettingBtnDebug;
        getByClass(classes.headerRight).prepend(embyButton(opt, opt.onClick));
        return true;
    }

    function quickDebug() {
        const flag = toggleSettingBtn2Header();
        embyToast({ text: `${lsKeys.quickDebugOn.name}: ${flag}!` });
        if (!window.ede) { window.ede = new EDE(); }
        lsSetItem(lsKeys.quickDebugOn.id, flag);
        checkRuntimeVars();
    }

    function checkRuntimeVars(exposeGlobalThis = true) {
        console.log('运行时变量检查');
        console.log(lsKeys.customeCorsProxyUrl.name ,corsProxy);
        console.log(lsKeys.customeDanmakuUrl.name, requireDanmakuPath);
        console.log('弹弹 play API 模板', dandanplayApi);
        if (exposeGlobalThis) { window.checkRuntimeVars = checkRuntimeVars; }
    }

    function doDanmakuSwitch() {
        const flag = !lsGetItem(lsKeys.switch.id);
        console.log(`切换${lsKeys.switch.name}: ${flag}`);
        if (window.ede.danmaku) {
            flag ? window.ede.danmaku.show() : window.ede.danmaku.hide();
        }
        const osdDanmakuSwitchBtn = getById(eleIds.danmakuSwitchBtn);
        if (osdDanmakuSwitchBtn) {
            osdDanmakuSwitchBtn.firstChild.innerHTML = flag ? iconKeys.comment : iconKeys.comments_disabled;
        }
        const switchElement = getById(eleIds.danmakuSwitch);
        if (switchElement) {
            switchElement.firstChild.innerHTML = flag ? iconKeys.switch_on : iconKeys.switch_off;
            switchElement.style.color = flag ? styles.colors.switchActiveColor : '';
        }
        lsSetItem(lsKeys.switch.id, flag);
    }

    function cancelManualSearch(dialogContainer) {
        const ede = window.ede;
        if (!ede) { return false; }
        if (dialogContainer && ede.searchDialogContainer && dialogContainer !== ede.searchDialogContainer) {
            return false;
        }
        if (ede.searchController) {
            try { ede.searchController.abort(); } catch (error) { console.warn(error); }
        }
        const oldDialog = ede.searchDialogContainer;
        ede.searchController = null;
        ede.searchDialogContainer = null;
        ede.searchGeneration += 1;
        if (oldDialog) {
            const spinnerRoot = oldDialog.closest('.' + classes.dialogContainer) || oldDialog;
            const spinner = getByClass(classes.mdlSpinner, spinnerRoot);
            if (spinner) { spinner.classList.add('hide'); }
            const searchButton = getById(eleIds.danmakuSearchBtn, oldDialog);
            if (searchButton) { searchButton.disabled = false; }
        }
        return true;
    }

    function beginManualSearch(dialogContainer) {
        cancelManualSearch();
        const ede = window.ede;
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const context = {
            generation: ede.searchGeneration,
            controller: controller,
            signal: controller ? controller.signal : undefined,
            dialogContainer: dialogContainer,
            dialogGeneration: ede.dialogGeneration,
        };
        ede.searchController = controller;
        ede.searchDialogContainer = dialogContainer;
        const spinner = getByClass(classes.mdlSpinner, ede.dialogRoot || dialogContainer);
        if (spinner) { spinner.classList.remove('hide'); }
        const searchButton = getById(eleIds.danmakuSearchBtn, dialogContainer);
        if (searchButton) { searchButton.disabled = true; }
        return context;
    }

    function isManualSearchCurrent(context) {
        const ede = window.ede;
        return !!ede && !!context
            && ede.searchGeneration === context.generation
            && ede.dialogGeneration === context.dialogGeneration
            && ede.dialogContainer === context.dialogContainer
            && context.dialogContainer.isConnected
            && (!context.signal || !context.signal.aborted);
    }

    function assertManualSearchCurrent(context) {
        if (!isManualSearchCurrent(context)) { throw createAbortError('忽略过期的手动搜索结果'); }
    }

    function finishManualSearch(context) {
        if (!isManualSearchCurrent(context)) { return; }
        const ede = window.ede;
        const spinner = getByClass(classes.mdlSpinner, ede.dialogRoot || context.dialogContainer);
        if (spinner) { spinner.classList.add('hide'); }
        const searchButton = getById(eleIds.danmakuSearchBtn, context.dialogContainer);
        if (searchButton) { searchButton.disabled = false; }
        if (ede.searchController === context.controller) { ede.searchController = null; }
        if (ede.searchDialogContainer === context.dialogContainer) { ede.searchDialogContainer = null; }
    }

    async function doDanmakuSearchEpisode() {
        const ede = window.ede;
        const dialogContainer = ede && ede.dialogContainer;
        const embySearch = getById(eleIds.danmakuSearchName, dialogContainer);
        if (!ede || !dialogContainer || !dialogContainer.isConnected || !embySearch) { return; }
        const context = beginManualSearch(dialogContainer);
        const danmakuRemarkEle = getById(eleIds.danmakuRemark, dialogContainer);
        try {
            await runDanmakuSearch(context, embySearch, danmakuRemarkEle);
        } catch (error) {
            if (!isAbortError(error) && isManualSearchCurrent(context)) {
                console.error('手动搜索失败:', error);
                danmakuRemarkEle.innerText = '搜索失败，请稍后重试';
            }
        } finally {
            finishManualSearch(context);
        }
    }

    async function runDanmakuSearch(context, embySearch, danmakuRemarkEle) {
        const dialogContainer = context.dialogContainer;
        const searchName = embySearch.value.trim();
        danmakuRemarkEle.parentNode.hidden = false;
        danmakuRemarkEle.innerText = searchName ? '' : '请填写标题';
        if (!searchName) {
            const switchButton = getById(eleIds.danmakuSwitchEpisode, dialogContainer);
            if (switchButton) { switchButton.disabled = true; }
            return;
        }

        // 合并所有启用源的搜索结果，并按优先级排序
        const apiPriority = getApiPriority();
        const apiConfigs = getApiConfigs();

        let allAnimes = [];
        for (const apiKey of apiPriority) {
            assertManualSearchCurrent(context);
            const config = apiConfigs[apiKey];
            // 确保自定义API有地址时才使用
            if (!config || !config.enabled || (apiKey === 'custom' && !config.prefix)) {
                continue;
            }

            let manualSearchTitle = searchName;
            let manualSearchEpisode = null;

            // 手动搜索时，同样为官方API优化SXXEXX格式
            if (apiKey === 'official') {
                const parsed = parseAnimeName(searchName);
                if (parsed.season !== null) {
                    manualSearchTitle = parsed.season === 1 ? parsed.title : `${parsed.title} 第${parsed.season}季`;
                    manualSearchEpisode = parsed.episode; // 使用从文件名解析出的集数
                    console.log(`[手动匹配][官方API优化] 格式化搜索: 标题='${manualSearchTitle}', 集数=${manualSearchEpisode}`);
                }
            }
            console.log(`[手动匹配][${config.name}] 正在搜索: 标题='${manualSearchTitle}', 集数=${manualSearchEpisode || '无'}`);
            const animaInfo = await fetchSearchEpisodes(
                manualSearchTitle, manualSearchEpisode, config.prefix, null, context.signal
            );
            assertManualSearchCurrent(context);
            if (animaInfo && animaInfo.animes.length > 0) {
                const selectableAnimes = animaInfo.animes.filter(anime =>
                    anime && Array.isArray(anime.episodes) && anime.episodes.length > 0
                );
                console.log(`[手动匹配][${config.name}] 搜索成功，找到 ${selectableAnimes.length} 个可用结果。`);
                // 为每个结果打上来源标签
                selectableAnimes.forEach(anime => { anime.apiPrefix = config.prefix; anime.apiName = config.name; });
                allAnimes.push(...selectableAnimes);
            } else {
                console.log(`[手动匹配][${config.name}] 未找到结果。`);
            }
        }

        assertManualSearchCurrent(context);
        if (allAnimes.length < 1) {
            danmakuRemarkEle.innerText = '搜索结果为空';
            getById(eleIds.danmakuSwitchEpisode, dialogContainer).disabled = true;
            getById(eleIds.danmakuEpisodeFlag, dialogContainer).hidden = true;
            return;
        } else {
            danmakuRemarkEle.innerText = '';
        }
        const danmakuAnimeDiv = getById(eleIds.danmakuAnimeDiv, dialogContainer);
        const danmakuEpisodeNumDiv = getById(eleIds.danmakuEpisodeNumDiv, dialogContainer);
        danmakuAnimeDiv.innerHTML = '';
        danmakuEpisodeNumDiv.innerHTML = '';
        window.ede.searchDanmakuOpts.animes = allAnimes;

        let selectAnimeIdx = allAnimes.findIndex(anime => anime.animeId == window.ede.searchDanmakuOpts.animeId);
        selectAnimeIdx = selectAnimeIdx !== -1 ? selectAnimeIdx : 0;
        const animeSelect = embySelect({ id: eleIds.danmakuAnimeSelect, label: '剧集: ', style: 'width: auto;max-width: 100%;' }
            , selectAnimeIdx, allAnimes, 'animeId', opt => `${opt.animeTitle} 类型：${opt.typeDescription} 来源：${opt.apiName}`, doDanmakuAnimeSelect);
        danmakuAnimeDiv.append(animeSelect);
        const episodes = allAnimes[selectAnimeIdx].episodes || [];
        const wantedEpisodeIndex = Number.isFinite(Number(window.ede.searchDanmakuOpts.episode))
            ? Number(window.ede.searchDanmakuOpts.episode) : 0;
        const selectedEpisodeIndex = Math.max(0, Math.min(wantedEpisodeIndex, Math.max(episodes.length - 1, 0)));
        const episodeNumSelect = embySelect({ id: eleIds.danmakuEpisodeNumSelect, label: '集数: ', style: 'width: auto;max-width: 100%;' }
            , selectedEpisodeIndex, episodes, 'episodeId', (opt, i) => `${i + 1} - ${opt.episodeTitle}`);
        danmakuEpisodeNumDiv.append(episodeNumSelect);
        getById(eleIds.danmakuEpisodeFlag, dialogContainer).hidden = false;
        getById(eleIds.danmakuSwitchEpisode, dialogContainer).disabled = !window.ede.searchDanmakuOpts.metadataReady;

        const selectedAnime = allAnimes[selectAnimeIdx];
        // 始终使用匹配到的海报，如果没有则使用官方API拼接
        getById(eleIds.searchImg, dialogContainer).src = selectedAnime.imageUrl || dandanplayApi.posterImg(selectedAnime.animeId);

        // 显示API来源
        const apiSourceDiv = getById(eleIds.searchApiSource, dialogContainer);
        if (apiSourceDiv) apiSourceDiv.innerText = `来源: ${selectedAnime.apiName}`;
    }

    async function doSearchTitleSwtich(e) {
        const ede = window.ede;
        const dialogContainer = ede && ede.dialogContainer;
        const dialogGeneration = ede && ede.dialogGeneration;
        const switchButton = e.currentTarget;
        const searchInputEle = getById(eleIds.danmakuSearchName, dialogContainer);
        const attrKey = 'isOriginalTitle';
        if (!switchButton || !searchInputEle) {
            await embyToast({ text: '切换原标题失败：搜索框已失效' });
            return;
        }
        const searchOpts = ede?.searchDanmakuOpts || {};
        if ('1' === switchButton.getAttribute(attrKey)) {
            if (!searchOpts.animeName) {
                await embyToast({ text: '切换标题失败：当前媒体标题为空' });
                return;
            }
            switchButton.setAttribute(attrKey, '0');
            searchInputEle.value = searchOpts.animeName;
            return;
        }

        const runtimeEpisodeInfo = window.ede?.episode_info;
        const { _episode_key } = searchOpts;
        const seriesOrMovieId = searchOpts.seriesOrMovieId || runtimeEpisodeInfo?.seriesOrMovieId;
        const optsOriginalTitle = typeof searchOpts.animeOriginalTitle === 'string'
            ? searchOpts.animeOriginalTitle.trim() : '';
        const runtimeOriginalTitle = typeof runtimeEpisodeInfo?.animeOriginalTitle === 'string'
            ? runtimeEpisodeInfo.animeOriginalTitle.trim() : '';
        let animeOriginalTitle = optsOriginalTitle || runtimeOriginalTitle;

        try {
            if (!animeOriginalTitle) {
                if (!seriesOrMovieId) {
                    await embyToast({ text: '获取原标题失败：缺少父级 Series/Movie 信息' });
                    return;
                }
                const item = await ApiClient.getItem(ApiClient.getCurrentUserId(), seriesOrMovieId);
                animeOriginalTitle = typeof item?.OriginalTitle === 'string'
                    ? item.OriginalTitle.trim() : '';
            }
            if (!animeOriginalTitle) {
                await embyToast({ text: '当前作品没有可用的原标题' });
                return;
            }

            // 设置弹窗可能在 API 返回前已切到其他视频，避免覆盖新的运行时状态。
            if (!window.ede || window.ede.dialogGeneration !== dialogGeneration
                || window.ede.dialogContainer !== dialogContainer || !dialogContainer.isConnected
                || window.ede.searchDanmakuOpts !== searchOpts
            ) {
                await embyToast({ text: '当前视频已变更，请重新打开设置后重试' });
                return;
            }
            switchButton.setAttribute(attrKey, '1');
            searchInputEle.value = animeOriginalTitle;
            searchOpts.animeOriginalTitle = animeOriginalTitle;

            const currentEpisodeInfo = window.ede?.episode_info;
            const isSameRuntimeEpisode = currentEpisodeInfo === runtimeEpisodeInfo
                || (currentEpisodeInfo
                    && currentEpisodeInfo.seriesOrMovieId === seriesOrMovieId
                    && Number(currentEpisodeInfo.episodeIndex) === Number(searchOpts.episode));
            if (isSameRuntimeEpisode && currentEpisodeInfo) {
                currentEpisodeInfo.animeOriginalTitle = animeOriginalTitle;
            }

            // 缓存不是切换原标题的前置条件；只更新已存在的当前 API 唯一缓存。
            try {
                const uniqueEpisodeKey = _episode_key && getEpisodeCacheKey(_episode_key);
                const cachedEpisodeInfoStr = uniqueEpisodeKey && localStorage.getItem(uniqueEpisodeKey);
                if (cachedEpisodeInfoStr) {
                    const cachedEpisodeInfo = JSON.parse(cachedEpisodeInfoStr);
                    if (cachedEpisodeInfo && typeof cachedEpisodeInfo === 'object') {
                        cachedEpisodeInfo.animeOriginalTitle = animeOriginalTitle;
                        localStorage.setItem(uniqueEpisodeKey, JSON.stringify(cachedEpisodeInfo));
                    }
                }
            } catch (cacheError) {
                console.warn('更新原标题缓存失败，本次切换仍然有效:', cacheError);
            }
        } catch (error) {
            console.error('获取原标题失败:', error);
            await embyToast({ text: '获取原标题失败，请稍后重试' });
        }
    }

    function doDanmakuAnimeSelect(value, index, option) {
        const dialogContainer = window.ede && window.ede.dialogContainer;
        if (!dialogContainer || !dialogContainer.isConnected) { return; }
        const numDiv = getById(eleIds.danmakuEpisodeNumDiv, dialogContainer);
        numDiv.innerHTML = '';
        const anime = window.ede.searchDanmakuOpts.animes[index];
        if (!anime || !Array.isArray(anime.episodes) || anime.episodes.length === 0) {
            const switchButton = getById(eleIds.danmakuSwitchEpisode, dialogContainer);
            if (switchButton) { switchButton.disabled = true; }
            return;
        }
        // 切换剧集时，默认选中第一个分集
        const episodeNumSelect = embySelect({ id: eleIds.danmakuEpisodeNumSelect, label: '集数: ' }, 0, anime.episodes, 'episodeId', (opt, i) => `${i + 1} - ${opt.episodeTitle}`);
        episodeNumSelect.style.maxWidth = '100%';
        numDiv.append(episodeNumSelect);

        // 始终使用匹配到的海报
        getById(eleIds.searchImg, dialogContainer).src = anime.imageUrl || dandanplayApi.posterImg(anime.animeId);

        // 更新API来源显示
        const apiSourceDiv = getById(eleIds.searchApiSource, dialogContainer);
        if (apiSourceDiv) apiSourceDiv.innerText = `来源: ${anime.apiName}`;
    }

    function doDanmakuSwitchEpisode() {
        const ede = window.ede;
        const dialogContainer = ede && ede.dialogContainer;
        const searchOpts = ede && ede.searchDanmakuOpts;
        const animeSelect = getById(eleIds.danmakuAnimeSelect, dialogContainer);
        const episodeNumSelect = getById(eleIds.danmakuEpisodeNumSelect, dialogContainer);
        if (!dialogContainer || !dialogContainer.isConnected || !searchOpts || !searchOpts.metadataReady
            || !searchOpts._episode_key || !animeSelect || !episodeNumSelect
        ) {
            embyToast({ text: '媒体信息尚未就绪，请稍后再试' });
            return;
        }
        const anime = searchOpts.animes[animeSelect.selectedIndex];
        if (!anime || !Array.isArray(anime.episodes) || !anime.episodes[episodeNumSelect.selectedIndex]) {
            embyToast({ text: '所选剧集没有可用分集' });
            return;
        }

        // 构造一个更完整的 episodeInfo 对象
        const { _episode_key, seriesOrMovieId } = searchOpts;
        const episodeInfo = {
            episodeId: episodeNumSelect.value,
            episodeTitle: anime.episodes[episodeNumSelect.selectedIndex].episodeTitle,
            episodeIndex: searchOpts.episode,
            bgmEpisodeIndex: episodeNumSelect.selectedIndex,
            animeId: anime.animeId,
            animeTitle: anime.animeTitle,
            animeOriginalTitle: searchOpts.animeOriginalTitle || '',
            imageUrl: anime.imageUrl,
            seriesOrMovieId: seriesOrMovieId,
            itemId: ede.activeLoadItemId || ede.itemId || '',
            apiPrefix: anime.apiPrefix,
            apiName: anime.apiName,
        };
        const seasonInfo = {
            name: anime.animeTitle,
            episodeOffset: episodeNumSelect.selectedIndex - searchOpts.episode,
            animeId: anime.animeId,
            apiPrefix: anime.apiPrefix,
            apiName: anime.apiName,
        }
        writeLsSeasonInfo(searchOpts._season_key, seasonInfo);

        const unique_episode_key = getEpisodeCacheKey(_episode_key);
        localStorage.setItem(unique_episode_key, JSON.stringify(episodeInfo));

        console.log(`手动匹配成功，已加载新弹幕信息:`, episodeInfo);
        loadDanmaku(LOAD_TYPE.RELOAD);
        closeEmbyDialog(ede.dialogRoot);
    }

    function writeLsSeasonInfo(_season_key, newSeasonInfo) {
        if (!_season_key) {
            return console.log(`_season_key is undefined, skip`);
        }
        let seasonInfoListStr = localStorage.getItem(_season_key);
        let seasonInfoList = seasonInfoListStr ? JSON.parse(seasonInfoListStr) : [];
        // 检查是否已经存在相同的 seasonInfo，避免重复添加
        const existingSeasonInfo = seasonInfoList.find(si => si.name === newSeasonInfo.name);
        if (!existingSeasonInfo) {
            seasonInfoList.push(newSeasonInfo);
        } else {
            // 如果存在，更新已有的 seasonInfo
            Object.assign(existingSeasonInfo, newSeasonInfo);
        }
        localStorage.setItem(_season_key, JSON.stringify(seasonInfoList));
    }

    function doDanmakuEngineSelect(value) {
        let selectedValue = value.id;
        if (lsCheckSet(lsKeys.engine.id, selectedValue)) {
            console.log(`已更改弹幕引擎为: ${selectedValue}`);
            loadDanmaku(LOAD_TYPE.RELOAD);
        }
    }

    function doDanmakuChConverChange(value) {
        window.ede.chConvert = value.id;
        lsSetItem(lsKeys.chConvert.id, window.ede.chConvert);
        loadDanmaku(LOAD_TYPE.REFRESH);
        console.log(value.name);
    }

    function doDanmuListOptsChange(value, index) {
        const danmuListEle = getById(eleIds.danmuListText);
        danmuListEle.style.display = index == lsKeys.danmuList.defaultValue ? 'none' : '';
        const f = new Intl.DateTimeFormat('default', { minute: '2-digit', second: '2-digit' });
        const hasShowSourceIds = lsGetItem(lsKeys.showSource.id).length > 0;
        danmuListEle.value = value.onChange(window.ede)
            .map((c, i) => `[${i + 1}][${f.format(new Date(c.time * 1000))}] : `
                + (hasShowSourceIds ? c.originalText : c.text)
                + (c.source ? ` [${c.source}]` : '')
                + (c.originalUserId ? `[${c.originalUserId}]` : '')
                + (c.cid ? `[${c.cid}]` : '')
                + `[${c.mode}]`
            ).join('\n');
    }

    function doDanmakuTypeFilterSelect() {
        const checkList = Array.from(document.getElementsByName(eleIds.danmakuTypeFilterSelectName))
            .filter(item => item.checked).map(item => item.value);
        lsSetItem(lsKeys.typeFilter.id, checkList);
        loadDanmaku(LOAD_TYPE.RELOAD);
        const idNameMap = new Map(Object.values(danmakuTypeFilterOpts).map(opt => [opt.id, opt.name]));
        console.log(`当前弹幕类型过滤为: ${JSON.stringify(checkList.map(s => idNameMap.get(s)))}`);
    }

    function doDanmakuSourceFilterSelect() {
        const checkList = Array.from(document.getElementsByName(eleIds.danmakuSourceFilterSelectName))
            .filter(item => item.checked).map(item => item.value);
        lsSetItem(lsKeys.sourceFilter.id, checkList);
        loadDanmaku(LOAD_TYPE.RELOAD);
        console.log(`当前弹幕来源平台过滤为: ${JSON.stringify(checkList)}`);
    }

    function doDanmakuShowSourceSelect() {
        const checkList = Array.from(document.getElementsByName(eleIds.danmakuShowSourceSelectName))
            .filter(item => item.checked).map(item => item.value);
        lsSetItem(lsKeys.showSource.id, checkList);
        loadDanmaku(LOAD_TYPE.RELOAD);
        const idNameMap = new Map(Object.values(showSource).map(opt => [opt.id, opt.name]));
        console.log(`当前弹幕显示来源为: ${JSON.stringify(checkList.map(s => idNameMap.get(s)))}`);
    }

    function onSliderChange(val, opts) {
        onSliderChangeLabel(opts.label ? opts.label : val, opts);
        if (opts.lsKey.id && lsCheckSet(opts.lsKey.id, val)) {
            let needReload = opts.needReload === undefined ? true : opts.needReload;
            if (opts.isManual) {
                needReload = false;
            }
            console.log(`${opts.lsKey.id} changed to ${val}, needReload: ${needReload}`);
            if (needReload) {
                changeFontStylePreview();
                loadDanmaku(LOAD_TYPE.RELOAD);
            }
        }
    }

    function onSliderChangeLabel(val, opts) {
        if (opts.labelId) { getById(opts.labelId).innerText = val; }
        if (opts.labelEle) { opts.labelEle.innerText = val; }
    }

    function doDanmakuFilterKeywordsBtnClick(event) {
        const btn = event.currentTarget;
        if (btn) {
            btn.style = '';
            btn.disabled = true;
        }
        let keywords = getById(eleIds.filterKeywordsId).value.trim();
        let enable = getById(eleIds.filterKeywordsEnableId).checked;
        lsCheckSet(lsKeys.filterKeywordsEnable.id, enable);

        if (!lsCheckSet(lsKeys.filterKeywords.id, keywords) && keywords === '') { return; }
        loadDanmaku(LOAD_TYPE.RELOAD);
    }

    function updateFilterKeywordsBtn(btn, flag, keywords) {
        const isSame = lsCheckOld(lsKeys.filterKeywordsEnable.id, flag) && lsCheckOld(lsKeys.filterKeywords.id, keywords);
        btn.firstChild.innerHTML = isSame ? iconKeys.done_disabled : iconKeys.done;
        btn.disabled = isSame;
    }

    function doConsoleLogChange(checked, container) {
        lsSetItem(lsKeys.consoleLogEnable.id, checked);
        const root = container || window.ede.dialogRoot || document;
        const consoleLogInfoEle = getById(eleIds.consoleLogInfo, root);
        const consoleLogTextEle = getById(eleIds.consoleLogText, root);
        if (!consoleLogInfoEle || !consoleLogTextEle) { return; }
        consoleLogInfoEle.style.display = checked ? '' : 'none';
        if (window.ede.dialogLogUnsubscribe) {
            window.ede.dialogLogUnsubscribe();
            window.ede.dialogLogUnsubscribe = null;
        }
        if (checked) {
            if (!window.ede.appLogAspect) {
                window.ede.appLogAspect = new AppLogAspect().init();
            }
            consoleLogTextEle.value = window.ede.appLogAspect.value;
            let unsubscribe = null;
            unsubscribe = window.ede.appLogAspect.on((newValue, lineCount) => {
                if (!consoleLogTextEle.isConnected) {
                    unsubscribe();
                    if (window.ede.dialogLogUnsubscribe === unsubscribe) {
                        window.ede.dialogLogUnsubscribe = null;
                    }
                    return;
                }
                if (consoleLogTextEle.value.length !== newValue.length) {
                    consoleLogTextEle.value = newValue;
                    consoleLogTextEle.scrollTop = consoleLogTextEle.scrollHeight;
                    const consoleLogCountLabel = getById(eleIds.consoleLogCountLabel, root);
                    if (consoleLogCountLabel) {
                        consoleLogCountLabel.innerHTML = `清空 ${lineCount} 行`;
                    }
                }
            });
            window.ede.dialogLogUnsubscribe = unsubscribe;
        } else {
            consoleLogTextEle.value = '';
            if (window.ede.appLogAspect) {
                window.ede.appLogAspect.destroy();
                window.ede.appLogAspect = null;
            }
        }
    }

    function getById(childId, parentNode = document) {
        if (!parentNode) { return null; }
        return parentNode.querySelector(`#${childId}`);
    }

    /**
     * @param {string} className - 元素的类名不带点
     * * @param {HTMLElement | null} [parentNode] - 父元素,默认为 document
     * @returns {HTMLElement | null} - 返回找到的单个元素或 null
     */
    function getByClass(className, parentNode = document) {
        if (!parentNode) { return null; }
        return parentNode.querySelector(`.${className}`);
    }

    /** 仅适用于 input 元素和下一个临近元素的事件 */
    function getTargetInput(e) {
        return e.target.tagName === 'INPUT' ? e.target : e.target.previousElementSibling;
    }

    /** props: {id: 'inputId', value: '', type: '', style: '',...} for setAttribute(key, value)
     * function will not setAttribute
     */
    function embyInput(props, onEnter, onChange) {
        const input = document.createElement('input', { is: 'emby-input' });
        objectEntries(props).forEach(([key, value]) => {
            if (typeof value !== 'function') { input.setAttribute(key, value); }
        });
        input.className = classes.embyInput; // searchfields-txtSearch: 半圆角
        if (typeof onEnter === 'function') {
            input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { onEnter(e); } });
        }
        if (typeof onChange === 'function') { input.addEventListener('change', onChange); }
        // 控制器输入左右超出边界时切换元素
        input.addEventListener('keydown', (event) => {
            if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
                    ((input.selectionStart === 0 && event.key === 'ArrowLeft') ||
                        (input.selectionEnd === input.value.length && event.key === 'ArrowRight'))) {
                event.stopPropagation();
                event.preventDefault()
                var options = {sourceElement: event.target, repeat: event.repeat, originalEvent: event };
                require(['inputmanager'], (inputmanager) => {
                    inputmanager.trigger(event.key.replace('Arrow', '').toLowerCase(), options);
                });
            }
        });
        return input;
    }

    function embyI(iconKey, extClassName) {
        const iNode = document.createElement('i');
        iNode.className = 'md-icon' + (extClassName ? ' ' + extClassName : '');
        iNode.style = 'pointer-events: none;';
        iNode.innerHTML = iconKey;
        return iNode;
    }

    /** props: {id: 'btnId', label: 'label text', style: '', iconKey: '',...} for setAttribute(key, value)
     * 'iconKey' will innerHTML <i>iconKey</i>|function will not setAttribute
     */
    function embyButton(props, onClick) {
        const button = document.createElement('button');
        // !!! important: this is must setAttribute('is', 'emby-xxx'), unknown reason
        button.setAttribute('is', 'emby-button');
        button.setAttribute('type', 'button');
        objectEntries(props).forEach(([key, value]) => {
            if (key !== 'iconKey' &&  typeof value !== 'function') { button.setAttribute(key, value); }
        });
        if (props.iconKey) {
            button.setAttribute('title', props.label);
            button.setAttribute('aria-label', props.label);
            button.innerHTML = embyI(props.iconKey).outerHTML;
            button.className = classes.embyButtons.iconButton;
        } else {
            button.classList.add(...classes.embyButtons.basic.split(' '));
            button.textContent = props.label;
        }
        if (typeof onClick === 'function') { button.addEventListener('click', onClick); }
        return button;
    }

    function embyALink(href, text) {
        const aEle = document.createElement('a');
        // !!! important: this is must setAttribute('is', 'emby-xxx'), unknown reason
        aEle.setAttribute('is', 'emby-linkbutton');
        aEle.href = href;
        aEle.textContent = text || href;
        aEle.target = '_blank';
        aEle.className = 'button-link button-link-color-inherit button-link-fontweight-inherit emby-button';
        if (OS.isMobile()) {
            aEle.addEventListener('click', (event) => {
                event.preventDefault();
                navigator.clipboard.writeText(href).then(() => {
                    console.log('Link copied to clipboard:', href);
                    const label = document.createElement('label');
                    label.textContent = '已复制';
                    label.style.color = 'green';
                    label.style.paddingLeft = '0.5em';
                    aEle.append(label);
                    setTimeout(() => {
                        aEle.removeChild(label);
                    }, 3000);
                }, (err) => {
                    console.error('Failed to copy link:', err);
                });
            });
        }
        return aEle;
    }

    function embyTabs(options, selectedValue, optionValueKey, optionTitleKey, onChange) {
        // !!! important: this is must { is: 'emby-xxx' }, unknown reason
        const tabs = document.createElement('div', { is: 'emby-tabs' });
        tabs.setAttribute('data-index', '0');
        tabs.className = classes.embyTabsDiv1;
        tabs.style.width = 'fit-content';
        const tabsSlider = document.createElement('div');
        tabsSlider.className = classes.embyTabsDiv2;
        tabsSlider.style.padding = '0.25em';
        options.forEach((option, index) => {
            const value = getValueOrInvoke(option, optionValueKey);
            const title = getValueOrInvoke(option, optionTitleKey);
            const tabButton = document.createElement('button');
            tabButton.id = option.id + 'Btn';
            tabButton.className = `${classes.embyTabsButton}${value == selectedValue ? ' emby-tab-button-active' : ''}`;
            tabButton.setAttribute('data-index', index);
            tabButton.textContent = title;
            tabButton.style.display = option.hidden ? 'none' : '';
            tabsSlider.append(tabButton);
        });
        tabs.append(tabsSlider);
        if (typeof onChange === 'function') {
            tabs.addEventListener('tabchange', e => onChange(options[e.detail.selectedTabIndex], e.detail.selectedTabIndex));
        }
        return tabs;
    }

    function embySelect(props, selectedIndexOrValue, options, optionValueKey, optionTitleKey, onChange, onFocus) {
        const defaultProps = { class: 'emby-select' };
        props = { ...defaultProps, ...props };
        if (!Number.isInteger(selectedIndexOrValue)) {
            selectedIndexOrValue = options.indexOf(selectedIndexOrValue);
        }
        // !!! important: this is must { is: 'emby-select' }
        const selectElement = document.createElement('select', { is: 'emby-select'});
        require(['browser'], (browser) => {
            if (browser.tv) {
                selectElement.classList.add(classes.embySelectTv);
            }
        });
        objectEntries(props).forEach(([key, value]) => {
            if (typeof value !== 'function') { selectElement.setAttribute(key, value); }
        });
        options.forEach((option, index) => {
            const value = getValueOrInvoke(option, optionValueKey, index);
            const title = getValueOrInvoke(option, optionTitleKey, index);
            const optionElement = document.createElement('option');
            optionElement.value = value;
            optionElement.textContent = title;
            if (index === selectedIndexOrValue) {
                optionElement.selected = true;
            }
            selectElement.append(optionElement);
        });
        if (typeof onChange === 'function') {
            selectElement.addEventListener('change', e => {
                onChange(e.target.value, e.target.selectedIndex, options[e.target.selectedIndex]);
            });
        }
        if (typeof onFocus === 'function') {
            selectElement.addEventListener('focus', onFocus);
        }
        // return selectElement;
        // !!! important, only emby-select must have selectLabel class wrapper
        const selectLabel = document.createElement('label');
        selectLabel.classList.add('selectLabel');
        selectLabel.appendChild(selectElement);
        return selectLabel;
    }

    function embyCheckboxList(id, checkBoxName, selectedStrArray, options, onChange, isVertical = false) {
        const checkboxContainer = document.createElement('div');
        checkboxContainer.setAttribute('class', classes.embyCheckboxList);
        checkboxContainer.setAttribute('style', isVertical ? '' : styles.embyCheckboxList);
        checkboxContainer.setAttribute('id', id);
        options.forEach(option => {
            checkboxContainer.append(embyCheckbox({ name: checkBoxName, label: option.name, value: option.id }
                , (selectedStrArray ? selectedStrArray.indexOf(option.id) > -1 : false) , onChange));
        });
        return checkboxContainer;
    }

    function embyCheckbox({ id, name, label, value }, checked = false, onChange) {
        const checkboxLabel = document.createElement('label');
        checkboxLabel.classList.add('emby-checkbox-label');
        checkboxLabel.setAttribute('style', 'width: auto;');
        // !!! important: this is must { is: 'emby-xxx' }, unknown reason
        const checkbox = document.createElement('input', { is: 'emby-checkbox' });
        checkbox.setAttribute('type', 'checkbox');
        checkbox.setAttribute('id', id);
        checkbox.setAttribute('name', name);
        checkbox.setAttribute('value', value);
        checkbox.checked = checked;
        checkbox.classList.add('emby-checkbox', 'chkEnableLiveTvAccess');
        if (typeof onChange === 'function') {
            checkbox.addEventListener('change', e => onChange(e.target.checked));
        }
        const span = document.createElement('span');
        span.setAttribute('class', 'checkboxLabel');
        span.innerHTML = label;
        checkboxLabel.append(checkbox);
        checkboxLabel.append(span);
        return checkboxLabel;
    }

    /** props: {id: 'textareaId',value: '', rows: 10,style: '', styleResize:''|'vertical'|'horizontal'
     *      , style: '', readonly: false} for setAttribute(key, value)
     * function will not setAttribute
     */
    function embyTextarea(props, onBlur) {
        const defaultProps = { rows: 10, styleResize: 'vertical', readonly: false };
        props = { ...defaultProps, ...props };
        const textarea = document.createElement('textarea', { is: 'emby-textarea' });
        objectEntries(props).forEach(([key, value]) => {
            if (typeof value !== 'function' && key !== 'readonly'
                && key !== 'styleResize' && key !== 'value') { textarea.setAttribute(key, value); }
        });
        textarea.className = 'txtOverview emby-textarea';
        textarea.readOnly = props.readonly;
        textarea.style.resize = props.styleResize;
        textarea.value = props.value;
        if (typeof onBlur === 'function') { textarea.addEventListener('blur', onBlur); }
        return textarea;
    }

   /**
    * @param {Object} opts { id: 'slider id', labelId: 'label id', orient: 'vertical' | 'horizontal' 垂直/水平, ... }
    *   , will return to the callback
    * @param {Function} onChange Trigger after end of tap/swipe, AndroidTV use this
    * @param {Function} onSliding when init/clicking/sliding, trigger every step, AndroidTV not trigger
    *   , but not trigger when init and options.value === options.min
    * @returns HTMLElement
    */
    function embySlider(opts = {}, onChange, onSliding) {
        const defaultOpts = {
            min: 0.1, max: 3, step: 0.1, orient: 'horizontal',
            'data-bubble': false, 'data-hoverthumb': true , style: '',
        };
        const options = { ...defaultOpts, ...opts };
        // !!! important: this is must { is: 'emby-xxx' }, unknown reason
        const slider = document.createElement('input', { is: 'emby-slider' });
        slider.setAttribute('type', 'range');
        if (opts.id) { slider.setAttribute('id', opts.id); }
        objectEntries(options).forEach(([key, value]) => {
            if (key === 'lsKey') {
                // opts.key = value.id;
                const optsKeys = Object.keys(opts);
                if (!optsKeys.includes('value')) { options.value = lsGetItem(value.id); }
                if (!optsKeys.includes('min')) { slider.setAttribute('min', value.min); }
                if (!optsKeys.includes('max')) { slider.setAttribute('max', value.max); }
                if (!optsKeys.includes('step')) { slider.setAttribute('step', value.step); }
            } else {
                slider.setAttribute(key, value);
            }
        });
        // other EventListeners : 'beginediting'(every step), 'endediting'(end of tap/swipe)
        if (typeof onChange === 'function') {
            slider.addEventListener('change', e => {
                opts.isManual = e.isManual;
                const nextEle = e.target.parentNode.nextElementSibling;
                opts.labelEle = nextEle.children.length > 0 ? nextEle.children[0] : nextEle;
                return onChange(e.target.value, opts);
            });
        }
        if (typeof onSliding === 'function') {
            slider.addEventListener('input', e => {
                const nextEle = e.target.parentNode.nextElementSibling;
                opts.labelEle = nextEle.children.length > 0 ? nextEle.children[0] : nextEle;
                return onSliding(e.target.value, opts);
            });
        }
        if (options.value || options.value === 0) {
            slider.setValue(options.value);
            waitForElement({ element: slider, needParent: true }, (ele) => {
                const e = new Event('change');
                e.isManual = true;
                slider.dispatchEvent(e);
            }).catch(error => {
                if (!isAbortError(error)) { console.error('滑块初始化失败:', error); }
            });
        }
        if (OS.isEmbyTheater()) {
            // 以下兼容旧版本emby,控制器操作锁定滑块焦点
            slider.addEventListener('keydown', e => {
                const orient = slider.getAttribute('orient') || 'horizontal';
                if ((orient === 'horizontal' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) ||
                    (orient === 'vertical' && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) {
                    e.stopPropagation();
                }
            });
        }
        return slider;
    }

    /**
     * see: ../web/modules/dialog/dialog.js
     * opts have type props: unknown
     * dialog have buttons prop: [{ type: 'submit', id: 'cancel', name:'取消', description: '无操作', href: 'index.html',  }]
     */
    async function embyDialog(opts = {}) {
        const defaultOpts = { text: '', title: '', timeout: 0, html: '', buttons: [] };
        opts = { ...defaultOpts, ...opts };
        return require(['dialog']).then(items => items[0](opts))
            .catch(error => { console.log('点击弹出框外部取消: ' + error) });
    }

    function closeEmbyDialog(dialogRoot) {
        const root = dialogRoot || (window.ede && window.ede.dialogRoot);
        if (!root) { return false; }
        const closeButton = getByClass(classes.formDialogFooterItem, root);
        if (closeButton) {
            closeButton.dispatchEvent(new Event('click'));
            return true;
        }
        return false;
    }

    function embyImg(src, style, id, draggable = false) {
        const img = document.createElement('img');
        img.id = id;
        img.src = src;
        img.style = style;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = draggable;
        img.className = 'coveredImage-noScale cardImage';
        return img;
    }

    function embyImgButton(childNode, btnStyle) {
        const btn = document.createElement('button');
        btn.style = btnStyle;
        btn.className = 'cardContent-button cardImageContainer cardPadder-portrait defaultCardBackground';
        btn.append(childNode);
        btn.addEventListener('focus', () => {
            btn.style.boxShadow = '0 0 0 5px green';
        });
        btn.addEventListener('blur', () => {
            btn.style.boxShadow = '';
        });
        return btn;
    }

    // see: ../web/modules/common/dialogs/alert.js
    async function embyAlert(opts = {}) {
        const defaultOpts = { text: '', title: '', timeout: 0, html: ''};
        opts = { ...defaultOpts, ...opts };
        return require(['alert']).then(items => items[0](opts))
            .catch(error => { console.log('点击弹出框外部取消: ' + error) });
    }

    // see: ../web/modules/toast/toast.js, 严禁滥用,因遮挡画面影响体验,不建议使用 icon,会导致小秘版弹窗居中且图标过大
    async function embyToast(opts = {}) {
        const defaultOpts = { text: '', secondaryText: '', icon: '', iconStrikeThrough: false};
        opts = { ...defaultOpts, ...opts };
        return require(['toast'], toast => toast(opts));
    }

    function getValueOrInvoke(option, keyOrFunc, index) {
        return typeof keyOrFunc === 'function' ? keyOrFunc(option, index) : option[keyOrFunc];
    }

    function getSettingsJson(space = 4) {
        return JSON.stringify(Object.fromEntries(objectEntries(lsKeys).map(
            ([key, value]) => [value.id, lsGetItem(value.id)])), null, space);
            // ([key, value]) => [value.id, { value: lsGetItem(value.id), name: value.name }])), null, space);
    }

    function settingsReset() {
        const defaultSettings = Object.fromEntries(
            objectEntries(lsKeys)
            .filter(([key, value]) => lsKeys.filterKeywords.id !== value.id)
            .map(([key, value]) => [value.id, value.defaultValue])
        );
        lsBatchSet(defaultSettings);
    }

    // 缓存相关方法
    function lsGetItem(id) {
        const key = lsGetKeyById(id);
        if (!key) { return null; }
        const defaultValue = lsKeys[key].defaultValue;
        const item = localStorage.getItem(id);
        if (item === null) { return defaultValue; }
        if (Array.isArray(defaultValue)) { return JSON.parse(item); }
        if (Array.isArray(defaultValue) || typeof defaultValue === 'object') { return JSON.parse(item); }
        if (typeof defaultValue === 'boolean') { return item === 'true'; }
        if (typeof defaultValue === 'number') { return parseFloat(item); }
        return item;
    }
    function lsCheckOld(id, value) {
        return JSON.stringify(lsGetItem(id)) === JSON.stringify(value);
    }
    function lsCheckSet(id, value) {
        if (lsCheckOld(id, value)) { return false; }
        lsSetItem(id, value);
        return true;
    }
    /** 批量设置缓存
     * @param {object} keyValues - 键值对对象,如 {key1: value1, key2: value2}
     * @returns {boolean} - 是否有更新
     */
    function lsBatchSet(keyValues, needCheck = true) {
        if (needCheck) {
            return objectEntries(keyValues).reduce((acc, [id, value]) => (acc || lsCheckSet(id, value)), false);
        } else {
            objectEntries(keyValues).forEach(([key, value]) => lsSetItem(key, value));
        }
    }
    function lsSetItem(id, value) {
        if (!lsGetKeyById(id)) { return; }
        let stringValue;
        if (Array.isArray(value)) {
            stringValue = JSON.stringify(value);
        } else if (typeof value === 'object') {
            stringValue = JSON.stringify(value);
        } else {
            stringValue = value;
        }
        localStorage.setItem(id, stringValue);
    }
    function lsGetKeyById(id) {
        return Object.keys(lsKeys).find(key => lsKeys[key].id === id);
    }
    function lsBatchRemove(prefixes) {
        return Object.keys(localStorage)
        .filter(key => prefixes.some(prefix => key.startsWith(prefix)))
            .map(key => localStorage.removeItem(key))
            .length > 0;
    }

    function destroyAllInterval() {
        window.ede.destroyIntervalIds.map(id => clearInterval(id));
        window.ede.destroyIntervalIds = [];
    }

    function cancelWaiters(waiterType) {
        const ede = window.ede;
        if (!ede || !ede.waiterCancels) { return; }
        ede.waiterCancels.slice().forEach(waiter => {
            if (!waiterType || waiter.type === waiterType) { waiter.cancel(); }
        });
    }

    /**
     * @param {string|object} target - 等待目标,string 为 selector,object 目标高级自定义 { element: ele, needParent: true }
     * @param {function} callback - 等待目标获取成功后的回调函数,参数为元素
     * @param {number} [timeout=10000] - 超时时间,默认10秒,0则不设置超时
     * @param {number} [interval=check_interval] - 检查间隔,默认200ms
     * @returns {Promise<HTMLElement|null>} - 返回一个 Promise 对象:
     *   - 如果目标元素在超时时间内被找到,Promise 将 resolve 为目标元素 (HTMLElement)
     *   - 如果超时且未找到目标元素,Promise 将 reject 为一个 Error 对象,表示查找失败
    */
    function waitForElement(target, callback, timeout = 10000, interval = check_interval, waiterType = 'general') {
        let intervalId = null;
        let timeoutId = null;
        let settled = false;
        const isSelector = typeof target === 'string' || !!target.selector;
        const selector = typeof target === 'string' ? target : target.selector;
        const queryRoot = !isSelector || typeof target === 'string' ? document : (target.root || document);
        const elementMark = isSelector ? selector : target.element.tagName;
        let waiterRecord = null;

        const promise = new Promise((resolve, reject) => {
            function unregister() {
                if (!window.ede || !waiterRecord) { return; }
                const index = window.ede.waiterCancels.indexOf(waiterRecord);
                if (index >= 0) { window.ede.waiterCancels.splice(index, 1); }
            }
            function clearTimers() {
                if (intervalId !== null) { clearInterval(intervalId); intervalId = null; }
                if (timeoutId !== null) { clearTimeout(timeoutId); timeoutId = null; }
            }
            function rejectWait(error) {
                if (settled) { return; }
                settled = true;
                clearTimers();
                unregister();
                reject(error);
            }
            function resolveWait(element) {
                if (settled) { return; }
                settled = true;
                clearTimers();
                unregister();
                try {
                    const callbackResult = callback ? callback(element) : null;
                    Promise.resolve(callbackResult).then(() => resolve(element), reject);
                } catch (error) {
                    reject(error);
                }
            }
            function checkElement() {
                let element = null;
                if (isSelector) {
                    element = queryRoot.querySelector(selector);
                } else {
                    if (target.needParent) {
                        element = target.element.parentNode;
                    } else {
                        element = target.element;
                    }
                }
                if (element) {
                    resolveWait(element);
                }
            }

            waiterRecord = {
                type: waiterType,
                cancel: () => rejectWait(createAbortError(`等待元素[${elementMark}]已取消`)),
            };
            if (window.ede) { window.ede.waiterCancels.push(waiterRecord); }
            checkElement();
            if (!settled) { intervalId = setInterval(checkElement, interval); }

            if (!settled && timeout > 0) {
                timeoutId = setTimeout(() => {
                    console.log(`waitForElement: unable to find element[${elementMark}], timeout: ${timeout}`);
                    rejectWait(new Error(`Element [${elementMark}] not found within ${timeout}ms`));
                }, timeout);
            }
        });
    
        return promise;
    }

    function addEasterEggListener() {
        const target = getByClass(classes.headerUserButton);
        if (!target) { return; }
        let longPressTimeout;
        function startLongPress() {
            longPressTimeout = setTimeout(() => {
                console.log('恭喜你发现了隐藏功能, 长按了 2 秒!');
                quickDebug();
            }, 2000);
        }
        function cancelLongPress() {
            clearTimeout(longPressTimeout);
        }
        const isMobile = OS.isMobile();
        let startEventName = isMobile ? 'touchstart' : 'mousedown';
        let endEventName = isMobile ? 'touchend' : 'mouseup';
        require(['browser'], (browser) => {
            if (browser.tv) {
                startEventName = 'focus';
                endEventName = 'blur';
            }
            if (target.getAttribute('startFlag') !== '1') {
                target.addEventListener(startEventName, startLongPress);
                target.setAttribute('startFlag', '1');
            }
            if (target.getAttribute('endFlag') !== '1') {
                target.addEventListener(endEventName, cancelLongPress);
                target.setAttribute('endFlag', '1');
            }
        });
        return () => {
            target.removeEventListener(startEventName, startLongPress);
            target.removeEventListener(endEventName, cancelLongPress);
            clearTimeout(longPressTimeout);
        };
    }

    function initCss() {
        // 修复emby小秘版播放过程中toast消息提示框不显示问题
        if (OS.isEmbyNoisyX()) {
            const existingStyle = document.querySelector('style[css-emby-noisyx-fix]');
            if (!existingStyle) {
                const style = document.createElement('style');
                style.setAttribute('css-emby-noisyx-fix', '');
                style.innerHTML = `
                    [class*="accent-"].noScrollY.transparentDocument .toast-group {
                        position: fixed;
                        top: auto;
                    }
                `;
                document.head.appendChild(style);
            }
        }
    }

    function removeHeaderClock() {
        const headerClockEle = getById('headerClock');
        if (headerClockEle) {
            headerClockEle.remove();
        }
        if (window.ede && window.ede.headerClockIntervalId) {
            clearInterval(window.ede.headerClockIntervalId);
            window.ede.headerClockIntervalId = null;
        }
    }

    function addHeaderClock() {
        removeHeaderClock();
        const warpper = getByClass('headerMiddle');
        let headerClockEle = getById('headerClock');
        if (!warpper) {
            return;
        }
        if (headerClockEle) {
            headerClockEle.remove();
        }
    
        const clockElement = document.createElement('div');
        clockElement.id = 'headerClock';
        warpper.append(clockElement);

        function updateClock() {
            const timeString = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            clockElement.textContent = timeString;
            // console.log(timeString);
            headerClockEle = getById('headerClock');
            if (!headerClockEle) {
                clearInterval(intervalId);
            }
        }
        updateClock();
        const intervalId = setInterval(updateClock, 1000);
    
        window.ede.headerClockIntervalId = intervalId;
        return intervalId;
    }

    function refreshEventListener(eventsMap) {
        objectEntries(eventsMap).forEach(([eventName, fn]) => {
            document.removeEventListener(eventName, fn);
            document.addEventListener(eventName, fn);
        });
    }

    function getAllPlaybackHandlers() {
        return {
            playbackstart: onPlaybackStart,
            playbackstop: onPlaybackStop,
            timeupdate: onAdapterTimeUpdate,
            pause: onAdapterPause,
            unpause: onAdapterUnpause,
        };
    }

    function unbindPlaybackEvents() {
        const ede = window.ede;
        if (!ede || !ede.boundPlayer || !ede.playbackEvents) { return; }
        objectEntries(getAllPlaybackHandlers()).forEach(([eventName, fn]) => {
            try { ede.playbackEvents.off(ede.boundPlayer, eventName, fn); } catch (error) { console.warn(error); }
        });
        ede.boundPlayer = null;
        ede.playbackEvents = null;
        ede.playbackManager = null;
    }

    async function playbackEventsRefresh(listenerToken) {
        const [playbackManager, events] = await require(['playbackManager', 'events']);
        if (!isListenerTokenCurrent(listenerToken)) { return null; }
        const player = playbackManager.getCurrentPlayer();
        if (!player) { return null; }
        const ede = window.ede;
        if (ede.boundPlayer && (ede.boundPlayer !== player || ede.playbackEvents !== events)) {
            unbindPlaybackEvents();
        }
        ede.boundPlayer = player;
        ede.playbackEvents = events;
        ede.playbackManager = playbackManager;
        const allHandlers = getAllPlaybackHandlers();
        objectEntries(allHandlers).forEach(([eventName, fn]) => {
            try { events.off(player, eventName, fn); } catch (error) { console.warn(error); }
        });
        const activeHandlers = {
            playbackstart: onPlaybackStart,
            playbackstop: onPlaybackStop,
        };
        if (ede.h5VideoAdapter) {
            activeHandlers.timeupdate = onAdapterTimeUpdate;
            activeHandlers.pause = onAdapterPause;
            activeHandlers.unpause = onAdapterUnpause;
        }
        objectEntries(activeHandlers).forEach(([eventName, fn]) => events.on(player, eventName, fn));
        return player;
    }

    function getNativeMedia(containerOnly = false) {
        const container = document.querySelector(mediaContainerQueryStr);
        let videos = container ? Array.from(container.querySelectorAll('video')) : [];
        if (videos.length === 0 && !containerOnly) {
            // 部分旧客户端把 video 放在 OSD 容器外；仅接受已知播放器容器/类，避免误选预览视频。
            videos = Array.from(document.querySelectorAll([
                'video.htmlvideoplayer',
                '.htmlVideoPlayerContainer video',
                '.videoPlayerContainer video',
                '[data-type="video-osd"] video',
            ].join(',')));
        }
        return videos.find(video => video.id !== eleIds.h5VideoAdapter
            && video.isConnected
            && !(video.closest && video.closest('.hide'))) || null;
    }

    function getActiveMedia() {
        const nativeMedia = getNativeMedia();
        if (nativeMedia) { return nativeMedia; }
        const ede = window.ede;
        const adapter = ede && ede.h5VideoAdapter ? ede.h5VideoAdapter : getById(eleIds.h5VideoAdapter);
        return adapter && adapter.isConnected ? adapter : null;
    }

    function stopNativeMediaMonitor() {
        const ede = window.ede;
        if (!ede) { return; }
        ede.nativeMediaMonitorGeneration += 1;
        if (ede.nativeMediaObserver) {
            ede.nativeMediaObserver.disconnect();
            ede.nativeMediaObserver = null;
        }
        if (ede.nativeMediaMonitorTimeoutId) {
            clearTimeout(ede.nativeMediaMonitorTimeoutId);
            ede.nativeMediaMonitorTimeoutId = null;
        }
        if (ede.nativeMediaMonitorIntervalId) {
            clearInterval(ede.nativeMediaMonitorIntervalId);
            ede.nativeMediaMonitorIntervalId = null;
        }
    }

    function upgradeToNativeMedia(nativeMedia, monitorGeneration) {
        const ede = window.ede;
        if (!ede || ede.nativeMediaMonitorGeneration !== monitorGeneration
            || !ede.h5VideoAdapter || !nativeMedia || !nativeMedia.isConnected
        ) { return; }
        const itemId = ede.activeLoadItemId || ede.itemId;
        console.log('检测到延迟出现的原生 video，正在从虚拟适配器升级');
        stopNativeMediaMonitor();
        cancelActiveLoad();
        destroyDanmakuVisuals(true);
        destroyH5VideoAdapter();
        if (itemId) {
            ede.itemId = itemId;
            ede.activeLoadItemId = itemId;
        }
        const listenerToken = beginListenerInitChain();
        scheduleListenerInit(0, listenerToken);
    }

    function startNativeMediaMonitor() {
        const ede = window.ede;
        if (!ede || !ede.h5VideoAdapter || typeof MutationObserver !== 'function') { return; }
        stopNativeMediaMonitor();
        const monitorGeneration = ede.nativeMediaMonitorGeneration;
        const checkNativeMedia = () => {
            if (!window.ede || window.ede.nativeMediaMonitorGeneration !== monitorGeneration) { return; }
            const nativeMedia = getNativeMedia(true);
            if (nativeMedia) { upgradeToNativeMedia(nativeMedia, monitorGeneration); }
        };
        ede.nativeMediaObserver = new MutationObserver(mutations => {
            const videoAdded = mutations.some(mutation => Array.from(mutation.addedNodes).some(node =>
                node.nodeType === 1 && (node.tagName === 'VIDEO'
                    || (node.querySelector && node.querySelector('video')))
            ));
            if (videoAdded) { checkNativeMedia(); }
        });
        ede.nativeMediaObserver.observe(document.body, {
            childList: true,
            subtree: true,
        });
        ede.nativeMediaMonitorIntervalId = setInterval(checkNativeMedia, 500);
        // 原生播放器若会创建 video，通常在播放初始化阶段完成；避免长期观察整个页面。
        ede.nativeMediaMonitorTimeoutId = setTimeout(() => {
            if (window.ede && window.ede.nativeMediaMonitorGeneration === monitorGeneration) {
                stopNativeMediaMonitor();
            }
        }, 15000);
        checkNativeMedia();
    }

    async function initH5VideoAdapter() {
        const nativeMedia = getNativeMedia();
        if (nativeMedia) {
            stopNativeMediaMonitor();
            destroyH5VideoAdapter();
            return nativeMedia;
        }
        console.log('播放页不存在 video 标签,适配器处理开始');
        let _media = getById(eleIds.h5VideoAdapter);
        if (!_media) {
            _media = document.createElement('video');
            // Apple 设备上此属性必须存在,否则 currentTime = 0 无法更新。
            if (OS.isApple()) { _media.src = ''; }
            _media.style.display = 'none';
            _media.id = eleIds.h5VideoAdapter;
            _media.classList.add('htmlvideoplayer', 'moveUpSubtitles');
            document.body.prepend(_media);
            const playPromise = _media.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {});
            }
        }
        window.ede.h5VideoAdapter = _media;
        videoTimeUpdateInterval(_media, true);
        startNativeMediaMonitor();
        console.log('已创建虚拟 video 标签,适配器处理正确结束');
        return _media;
    }

    function onAdapterTimeUpdate() {
        const ede = window.ede;
        const _media = ede && ede.h5VideoAdapter;
        const playbackManager = ede && ede.playbackManager;
        const player = ede && ede.boundPlayer;
        if (!_media || !playbackManager || !player) { return; }
        try {
            const realCurrentTime = playbackManager.currentTime(player) / 1e7;
            const mediaTime = _media.currentTime;
            _media.currentTime = realCurrentTime;
            const playerState = playbackManager.getPlayerState();
            const playState = playerState && playerState.PlayState;
            _media.playbackRate = playState && playState.PlaybackRate ? playState.PlaybackRate : 1;
            if (Math.abs(mediaTime - realCurrentTime) > 2) {
                _media.dispatchEvent(new Event('seeking'));
            }
            if (lsGetItem(lsKeys.debugH5VideoAdapterEnable.id)) {
                console.warn(`${eleIds.h5VideoAdapter}, currentTime: ${_media.currentTime}, playbackRate: ${_media.playbackRate}`);
            }
        } catch (error) {
            console.warn('同步虚拟 video 时间失败:', error);
        }
    }

    function onAdapterPause() {
        const _media = window.ede && window.ede.h5VideoAdapter;
        if (!_media) { return; }
        _media.dispatchEvent(new Event('pause'));
        videoTimeUpdateInterval(_media, false);
    }

    function onAdapterUnpause() {
        const _media = window.ede && window.ede.h5VideoAdapter;
        if (!_media) { return; }
        _media.dispatchEvent(new Event('play'));
        videoTimeUpdateInterval(_media, true);
    }

    function destroyH5VideoAdapter() {
        const ede = window.ede;
        const adapter = ede && ede.h5VideoAdapter ? ede.h5VideoAdapter : getById(eleIds.h5VideoAdapter);
        if (adapter) {
            videoTimeUpdateInterval(adapter, false);
            adapter.remove();
        }
        if (ede) { ede.h5VideoAdapter = null; }
    }

    // 平滑补充<video> timeupdate 中秒级间隔缺失的 100ms 间隙
    function videoTimeUpdateInterval(media, enable) {
        const _media = media || (window.ede && window.ede.h5VideoAdapter);
        if (!_media || _media.id !== eleIds.h5VideoAdapter) { return; }
        if (enable && !_media.timeupdateIntervalId) {
            _media.timeupdateIntervalId = setInterval(() => { _media.currentTime += 100 / 1e3 }, 100);
        } else if (!enable && _media.timeupdateIntervalId) {
            clearInterval(_media.timeupdateIntervalId);
            _media.timeupdateIntervalId = null;
        }
    }

    function teardownPlaybackSession() {
        const ede = window.ede;
        if (!ede) { return; }
        cancelActiveLoad();
        destroyDanmakuVisuals(true);
        danmakuAutoFilterCancel();
        timeoutCallbackClear();
        removeHeaderClock();
        cancelWaiters();
        destroyAllInterval();
        cancelListenerInit();
        cancelPlaybackStartConfirmation();
        stopNativeMediaMonitor();
        const dialogRoot = ede.dialogRoot;
        const dialogContainer = ede.dialogContainer;
        const dialogGeneration = ede.dialogGeneration;
        if (dialogRoot) { closeEmbyDialog(dialogRoot); }
        cleanupDialogState(dialogContainer, dialogGeneration);
        destroyH5VideoAdapter();
        unbindPlaybackEvents();
        document.removeEventListener('video-osd-show', onVideoOsdShow);
        document.removeEventListener('video-osd-hide', onVideoOsdHide);
        removeAllById(eleIds.danmakuCtr);
        if (ede.dialogLogUnsubscribe) {
            ede.dialogLogUnsubscribe();
            ede.dialogLogUnsubscribe = null;
        }
        if (ede.appLogAspect) {
            ede.appLogAspect.destroy();
            ede.appLogAspect = null;
        }
        ede.uiInitPromise = null;
        if (ede.episode_info) {
            ede.previous_episode_info = { ...ede.episode_info };
            ede.episode_info = null;
        }
        ede.activeLoadItemId = '';
        ede.itemId = '';
    }

    function beforeDestroy(e) {
        if (!e.detail || e.detail.type !== 'video-osd') {
            return;
        }
        teardownPlaybackSession();
        // 退出播放页面重置轴偏秒
        lsSetItem(lsKeys.timelineOffset.id, lsKeys.timelineOffset.defaultValue);
    }

    function beginListenerInitChain() {
        const ede = window.ede;
        if (!ede) { return -1; }
        if (ede.listenerRetryTimeoutId) {
            clearTimeout(ede.listenerRetryTimeoutId);
            ede.listenerRetryTimeoutId = null;
        }
        return ++ede.listenerGeneration;
    }

    function cancelListenerInit() {
        beginListenerInitChain();
    }

    async function scheduleListenerInit(attempt = 0, listenerToken) {
        const ede = window.ede;
        if (!ede) { return; }
        const token = listenerToken === undefined ? beginListenerInitChain() : listenerToken;
        if (token !== ede.listenerGeneration) { return; }
        let ready = false;
        try {
            ready = await initListener(token);
        } catch (error) {
            if (token === ede.listenerGeneration) { console.error('播放器Listener初始化失败:', error); }
        }
        if (!window.ede || token !== window.ede.listenerGeneration) { return; }
        if (ready) {
            ede.listenerRetryTimeoutId = null;
            if (!ede.loading && !ede.danmaku && ede.itemId) {
                loadDanmaku(LOAD_TYPE.INIT, ede.itemId);
            }
            return;
        }
        if (attempt >= 20) {
            console.error('播放器Listener初始化超时');
            return;
        }
        ede.listenerRetryTimeoutId = setTimeout(() => {
            if (window.ede && token === window.ede.listenerGeneration) {
                window.ede.listenerRetryTimeoutId = null;
                scheduleListenerInit(attempt + 1, token);
            }
        }, 250);
    }

    function onViewShow(e) {
        console.log(e.type, e);
        if (!window.ede) { window.ede = new EDE(); }
        const itemId = e.detail && e.detail.params && e.detail.params.id ? e.detail.params.id : '';
        window.ede.itemId = itemId;
        window.ede.activeLoadItemId = itemId;
        customeUrl.init();
        lsGetItem(lsKeys.quickDebugOn.id) && !getById(eleIds.danmakuSettingBtnDebug) && quickDebug();
        addEasterEggListener();
        if (e.detail.type === 'video-osd') {
            if (!window.ede.appLogAspect && lsGetItem(lsKeys.consoleLogEnable.id)) {
                window.ede.appLogAspect = new AppLogAspect().init();
            }
            initUI();
            const listenerToken = beginListenerInitChain();
            initH5VideoAdapter().then(() => scheduleListenerInit(0, listenerToken)).catch(error => {
                console.error('视频适配器初始化失败:', error);
            });
            initCss();
        }
    }

    // emby/jellyfin CustomEvent. see: https://github.com/MediaBrowser/emby-web-defaultskin/blob/822273018b82a4c63c2df7618020fb837656868d/nowplaying/videoosd.js#L698
    refreshEventListener({ 'viewshow': onViewShow });
    refreshEventListener({ 'viewbeforehide': beforeDestroy });

})();
