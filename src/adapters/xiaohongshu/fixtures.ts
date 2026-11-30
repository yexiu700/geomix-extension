import type { ExtensionPendingTaskDto } from '../../shared/bridge-contract';

export type XiaohongshuEditorFixtureOptions = {
  includeDraftButton?: boolean;
  draftButtonLabel?: string;
  includePublishButton?: boolean;
  includeVideoInput?: boolean;
  includeImageInput?: boolean;
  useTiptapEditor?: boolean;
};

export function createXiaohongshuEditorDocument(
  options: XiaohongshuEditorFixtureOptions = {},
): Document {
  const {
    includeDraftButton = true,
    draftButtonLabel = '暂存离开',
    includePublishButton = true,
    includeVideoInput = true,
    includeImageInput = true,
    useTiptapEditor = false,
  } = options;

  const doc = document.implementation.createHTMLDocument('小红书创作服务平台 - 发布笔记');

  const root = doc.createElement('div');
  root.className = 'creator-publish-page';

  const uploadWrapper = doc.createElement('div');
  uploadWrapper.className = 'upload-wrapper';
  if (includeVideoInput) {
    const videoInput = doc.createElement('input');
    videoInput.type = 'file';
    videoInput.accept = '.mp4,.mov,video/mp4';
    videoInput.className = 'video-upload-input';
    uploadWrapper.appendChild(videoInput);
  }
  if (includeImageInput) {
    const imageInput = doc.createElement('input');
    imageInput.type = 'file';
    imageInput.accept = '.jpg,.jpeg,.png,.webp,image/*';
    imageInput.className = 'upload-input';
    imageInput.multiple = true;
    uploadWrapper.appendChild(imageInput);
  }
  root.appendChild(uploadWrapper);

  const titleContainer = doc.createElement('div');
  titleContainer.className = 'titleInput';
  const titleInput = doc.createElement('input');
  titleInput.type = 'text';
  titleInput.className = 'd-text';
  titleInput.placeholder = '填写标题会有更多赞哦～';
  titleContainer.appendChild(titleInput);
  root.appendChild(titleContainer);

  const editorContainer = doc.createElement('div');
  if (useTiptapEditor) {
    const tiptap = doc.createElement('div');
    tiptap.className = 'tiptap ProseMirror';
    tiptap.setAttribute('contenteditable', 'true');
    tiptap.setAttribute('data-placeholder', '填写正文');
    editorContainer.appendChild(tiptap);
  } else {
    editorContainer.id = 'quillEditor';
    const qlEditor = doc.createElement('div');
    qlEditor.className = 'ql-editor';
    qlEditor.setAttribute('contenteditable', 'true');
    qlEditor.setAttribute('data-placeholder', '填写正文');
    editorContainer.appendChild(qlEditor);
  }
  root.appendChild(editorContainer);

  const footer = doc.createElement('div');
  footer.className = 'submit-footer';
  if (includeDraftButton) {
    const draftBtn = doc.createElement('button');
    draftBtn.type = 'button';
    draftBtn.className = 'd-button draft-btn';
    draftBtn.textContent = draftButtonLabel;
    footer.appendChild(draftBtn);
  }
  if (includePublishButton) {
    const publishBtn = doc.createElement('button');
    publishBtn.type = 'button';
    publishBtn.className = 'd-button publishBtn red';
    publishBtn.textContent = '发布';
    footer.appendChild(publishBtn);
  }
  root.appendChild(footer);

  doc.body.appendChild(root);
  return doc;
}

export function createXiaohongshuLoginDocument(): Document {
  const doc = document.implementation.createHTMLDocument('小红书创作服务平台 - 登录');
  const modal = doc.createElement('div');
  modal.className = 'login-container';
  modal.innerHTML = '<h2>扫码登录</h2><p>请使用小红书 App 扫码登录创作服务平台</p>';
  doc.body.appendChild(modal);
  return doc;
}

export function createXiaohongshuTaskFixture(
  overrides: Partial<ExtensionPendingTaskDto> = {},
): ExtensionPendingTaskDto {
  return {
    taskId: 'task-xhs-001',
    articleId: 'article-xhs-001',
    brandId: 'brand-demo-cn',
    brandName: 'DemoBrand',
    provider: 'XIAOHONGSHU_EXT',
    channelLabel: '小红书图文笔记',
    status: 'READY_TO_PUBLISH',
    variantTitle: '2026实测避坑指南：选对关键参数不花冤枉钱',
    variantMarkdown: '第一段核心结论与实测对比。\n\n第二段选购建议 #实测避坑 #好物推荐',
    variantHtml:
      '<p>第一段核心结论与实测对比。</p><p>第二段选购建议 #实测避坑 #好物推荐</p><img src="https://cdn.example.com/hotlink.png" alt="forbidden" /><script>window.__xss=1</script>',
    targetUrlHint: null,
    mediaAssets: [
      {
        url: 'https://cdn.example.com/assets/xhs-cover.png',
        alt: '实测封面图',
        mime: 'image/png',
      },
      {
        url: 'https://cdn.example.com/assets/xhs-detail.jpg',
        alt: '参数对比图',
        mime: 'image/jpeg',
      },
    ],
    complianceChecklist: ['确认不使用绝对化用语', '核对封面与话题标签'],
    updatedAt: '2026-04-20T08:00:00.000Z',
    ...overrides,
  };
}
