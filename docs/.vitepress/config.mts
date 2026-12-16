import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'

export default withMermaid(
  defineConfig({
    lang: 'zh-CN',
    title: 'mini-cordis',
    description: '用 DeepSeek Harness 的 Cordis 框架，从零构建一个完整的 Agent 运行时',

    // GitHub Pages 部署在子路径 /mini-cordis/ 下
    base: '/mini-cordis/',

    // 章节文档里的「本章代码」链接指向 ../code/chNN/ 下的 .ts 文件，
    // 默认链接检查会误报死链；代码链接以纯文本展示路径即可
    ignoreDeadLinks: [/code\/ch\d+/],

    vite: {
      // 允许从仓库根目录（../code）提供逐章代码文件，
      // 站点里可以用相对链接直接跳到代码，对照阅读
      fs: {
        allow: ['..'],
      },
    },

    mermaid: {
      theme: 'default',
    },

    themeConfig: {
      nav: [
        { text: '首页', link: '/' },
        { text: '第 1 章', link: '/01-first-plugin' },
        { text: 'mini-dsh 成品', link: '/09-full-runtime' },
        {
          text: '资源',
          items: [
            { text: 'Cordis 上游仓库', link: 'https://github.com/cordiverse/cordis' },
            { text: 'DeepSeek Harness', link: 'https://github.com/deepseek-ai/deepseek-harness' },
          ],
        },
      ],

      sidebar: [
        {
          text: '开场',
          items: [{ text: '这个项目怎么学', link: '/' }],
        },
        {
          text: '第一篇 · 插件框架地基',
          items: [
            { text: '第 1 章 · 先跑起来', link: '/01-first-plugin' },
            { text: '第 2 章 · 生命周期与效果', link: '/02-lifecycle-and-effects' },
            { text: '第 3 章 · 服务与依赖', link: '/03-services' },
            { text: '第 4 章 · 事件系统', link: '/04-events' },
          ],
        },
        {
          text: '第二篇 · 工程化能力',
          items: [
            { text: '第 5 章 · 配置与校验', link: '/05-config' },
            { text: '第 6 章 · 组合与热重载', link: '/06-composition-and-hmr' },
            { text: '第 7 章 · 作用域与隔离', link: '/07-scope-and-isolate' },
          ],
        },
        {
          text: '第三篇 · 造出 mini-dsh',
          items: [
            { text: '第 8 章 · 对接 harness 服务', link: '/08-into-the-harness' },
            { text: '第 9 章 · 完整的 mini-dsh', link: '/09-full-runtime' },
            { text: '第 10 章 · 毕业：从 mini-cordis 到真实 dsh', link: '/10-graduation' },
          ],
        },
      ],

      outline: {
        label: '本页目录',
      },

      docFooter: {
        prev: '上一页',
        next: '下一页',
      },

      search: {
        provider: 'local',
        options: {
          translations: {
            button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
            modal: {
              noResultsText: '未找到结果',
              resetButtonTitle: '清除',
              footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
            },
          },
        },
      },

      footer: {
        message: '教程正文采用 CC BY-NC-SA 4.0 · 示例代码可自由使用',
        copyright: 'mini-cordis',
      },
    },
  }),
  {
    // vitepress-plugin-mermaid 需要显式声明使用的 mermaid 版本
    mermaidVersion: '11',
  },
)