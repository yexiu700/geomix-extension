import { describe, expect, it, vi } from 'vitest';
import type { ImageUploadResult, ImageUploadTarget, LocalImageUploader } from '../types';
import {
  createXiaohongshuEditorDocument,
  createXiaohongshuLoginDocument,
  createXiaohongshuTaskFixture,
} from './fixtures';
import {
  XIAOHONGSHU_EDITOR_ENTRY_URL,
  XIAOHONGSHU_MAX_TITLE_LENGTH,
  createXiaohongshuAdapter,
  xiaohongshuAdapter,
} from './xiaohongshu.adapter';

function createMockUploader(
  result: ImageUploadResult = { uploadedImages: 2, failedImages: 0, failures: [] },
): {
  uploader: LocalImageUploader;
  calls: Array<{ assetsCount: number; target: ImageUploadTarget }>;
} {
  const calls: Array<{ assetsCount: number; target: ImageUploadTarget }> = [];
  const uploader: LocalImageUploader = {
    uploadAll: vi.fn(async (assets, target) => {
      calls.push({ assetsCount: assets.length, target });
      return result;
    }),
  };
  return { uploader, calls };
}

describe('adapters/xiaohongshu/xiaohongshu.adapter', () => {
  it('exposes canonical metadata for XIAOHONGSHU_EXT', () => {
    expect(xiaohongshuAdapter.provider).toBe('XIAOHONGSHU_EXT');
    expect(xiaohongshuAdapter.displayName).toBe('小红书');
    expect(xiaohongshuAdapter.editorEntryUrl).toBe(XIAOHONGSHU_EDITOR_ENTRY_URL);
    expect(xiaohongshuAdapter.publishedUrlPatterns.length).toBeGreaterThanOrEqual(2);
  });

  describe('isLoggedInEditor()', () => {
    it('returns true on creator publish/update pages when no login gate is visible', () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuEditorDocument();

      expect(
        adapter.isLoggedInEditor(
          doc,
          new URL('https://creator.xiaohongshu.com/publish/publish?from=menu&target=image'),
        ),
      ).toBe(true);
      expect(
        adapter.isLoggedInEditor(
          doc,
          new URL('https://creator.xiaohongshu.com/publish/update/65a1b2c3000000001e02a3b4'),
        ),
      ).toBe(true);
    });

    it('returns false when login gate is visible or URL is not a creator editor page', () => {
      const adapter = createXiaohongshuAdapter();
      const loginDoc = createXiaohongshuLoginDocument();
      const editorDoc = createXiaohongshuEditorDocument();

      expect(
        adapter.isLoggedInEditor(
          loginDoc,
          new URL('https://creator.xiaohongshu.com/publish/publish'),
        ),
      ).toBe(false);
      expect(
        adapter.isLoggedInEditor(editorDoc, new URL('https://creator.xiaohongshu.com/login')),
      ).toBe(false);
      expect(
        adapter.isLoggedInEditor(
          editorDoc,
          new URL('https://www.xiaohongshu.com/explore/65a1b2c3000000001e02a3b4'),
        ),
      ).toBe(false);
    });
  });

  describe('injectDraft()', () => {
    it('injects title & sanitized body, relays images to image-only fileInput, triggers safe draft button, and never clicks publish', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuEditorDocument();
      const task = createXiaohongshuTaskFixture({
        variantTitle: '实测避坑指南：选对参数',
      });

      const draftBtn = doc.querySelector('.draft-btn') as HTMLButtonElement;
      const publishBtn = doc.querySelector('.publishBtn') as HTMLButtonElement;
      const draftClicks = vi.fn();
      const publishClicks = vi.fn();
      draftBtn.addEventListener('click', draftClicks);
      publishBtn.addEventListener('click', publishClicks);

      const { uploader, calls } = createMockUploader({
        uploadedImages: 2,
        failedImages: 0,
        failures: [],
      });

      const report = await adapter.injectDraft(doc, task, uploader);

      expect(report.ok).toBe(true);
      expect(report.stage).toBe('INJECTED');
      expect(report.uploadedImages).toBe(2);
      expect(report.failedImages).toBe(0);

      const titleInput = doc.querySelector('.titleInput input') as HTMLInputElement;
      const bodyEditor = doc.querySelector('#quillEditor .ql-editor') as HTMLElement;
      expect(titleInput.value).toBe('实测避坑指南：选对参数');
      expect(bodyEditor.textContent).toContain('第一段核心结论与实测对比');
      expect(bodyEditor.querySelector('img')).toBeNull();
      expect(bodyEditor.querySelector('script')).toBeNull();

      expect(calls).toHaveLength(1);
      expect(calls[0]?.assetsCount).toBe(2);
      expect(calls[0]?.target.fileInput?.className).toBe('upload-input');

      expect(draftClicks).toHaveBeenCalledTimes(1);
      expect(publishClicks).not.toHaveBeenCalled();
    });

    it('supports Tiptap ProseMirror editor and warns when title exceeds 20 chars or mediaAssets is empty', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuEditorDocument({
        useTiptapEditor: true,
        includeDraftButton: false,
      });
      const longTitle = '这是一个超过二十个字的小红书测试标题用来验证运营提醒是否准确';
      expect(longTitle.length).toBeGreaterThan(XIAOHONGSHU_MAX_TITLE_LENGTH);

      const task = createXiaohongshuTaskFixture({
        variantTitle: longTitle,
        variantHtml: '',
        variantMarkdown: '纯 Markdown 第一段\n\n第二段 #测试话题',
        mediaAssets: [],
      });
      const { uploader } = createMockUploader({ uploadedImages: 0, failedImages: 0, failures: [] });

      const report = await adapter.injectDraft(doc, task, uploader);

      expect(report.ok).toBe(true);
      expect(report.stage).toBe('INJECTED');
      expect(report.operatorReminders?.some((r) => r.includes('20 字上限'))).toBe(true);
      expect(report.operatorReminders?.some((r) => r.includes('至少需要 1 张封面图片'))).toBe(true);

      const editor = doc.querySelector('.tiptap.ProseMirror') as HTMLElement;
      expect(editor.textContent).toContain('纯 Markdown 第一段');
      expect(editor.textContent).toContain('#测试话题');
    });

    it('returns AUTH_REQUIRED when login modal is visible', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuLoginDocument();
      const task = createXiaohongshuTaskFixture();
      const { uploader } = createMockUploader();

      const report = await adapter.injectDraft(doc, task, uploader);

      expect(report.ok).toBe(false);
      expect(report.stage).toBe('AUTH_REQUIRED');
    });

    it('returns EDITOR_NOT_FOUND when editor elements are missing', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = document.implementation.createHTMLDocument('小红书创作服务平台');
      const task = createXiaohongshuTaskFixture();
      const { uploader } = createMockUploader();

      const report = await adapter.injectDraft(doc, task, uploader);

      expect(report.ok).toBe(false);
      expect(report.stage).toBe('EDITOR_NOT_FOUND');
    });

    it('returns PARTIAL_MEDIA_FAILED with redacted failure details when image upload partially fails', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuEditorDocument();
      const task = createXiaohongshuTaskFixture();
      const { uploader } = createMockUploader({
        uploadedImages: 1,
        failedImages: 1,
        failures: [
          {
            url: 'https://cdn.example.com/assets/xhs-detail.jpg?token=gmext_test_secret_123456',
            alt: '参数对比图',
            reason: 'HTTP 403 Forbidden with gmext_test_secret_123456',
          },
        ],
      });

      const report = await adapter.injectDraft(doc, task, uploader);

      expect(report.ok).toBe(false);
      expect(report.stage).toBe('PARTIAL_MEDIA_FAILED');
      expect(report.uploadedImages).toBe(1);
      expect(report.failedImages).toBe(1);
      expect(report.failedImageDetails?.[0]?.reason).not.toContain('gmext_test_secret_123456');
      expect(report.failedImageDetails?.[0]?.url).not.toContain('gmext_test_secret_123456');
    });

    it('refuses to click disguised publish or submit buttons', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuEditorDocument({ includeDraftButton: false });

      const disguisedSubmit = doc.createElement('button');
      disguisedSubmit.type = 'submit';
      disguisedSubmit.textContent = '存草稿';
      const submitSpy = vi.fn();
      disguisedSubmit.addEventListener('click', submitSpy);
      doc.body.appendChild(disguisedSubmit);

      const disguisedPublishAttr = doc.createElement('button');
      disguisedPublishAttr.type = 'button';
      disguisedPublishAttr.setAttribute('data-action', 'publish-note');
      disguisedPublishAttr.textContent = '暂存离开';
      const attrSpy = vi.fn();
      disguisedPublishAttr.addEventListener('click', attrSpy);
      doc.body.appendChild(disguisedPublishAttr);

      const task = createXiaohongshuTaskFixture({ mediaAssets: [] });
      const { uploader } = createMockUploader({ uploadedImages: 0, failedImages: 0, failures: [] });

      const report = await adapter.injectDraft(doc, task, uploader);

      expect(report.ok).toBe(true);
      expect(submitSpy).not.toHaveBeenCalled();
      expect(attrSpy).not.toHaveBeenCalled();
    });

    it('rejects tasks belonging to a different provider', async () => {
      const adapter = createXiaohongshuAdapter();
      const doc = createXiaohongshuEditorDocument();
      const task = createXiaohongshuTaskFixture({ provider: 'ZHIHU_EXT' });
      const { uploader } = createMockUploader();

      const report = await adapter.injectDraft(doc, task, uploader);
      expect(report.ok).toBe(false);
      expect(report.stage).toBe('EDITOR_NOT_FOUND');
    });
  });

  describe('extractPublishedUrl()', () => {
    it('extracts and strips query/hash from canonical explore and discovery/item URLs', () => {
      const adapter = createXiaohongshuAdapter();
      const doc = document.implementation.createHTMLDocument('小红书笔记');

      expect(
        adapter.extractPublishedUrl(
          new URL(
            'https://www.xiaohongshu.com/explore/65a1b2c3000000001e02a3b4?xsec_token=abc&xsec_source=pc_feed#top',
          ),
          doc,
        ),
      ).toBe('https://www.xiaohongshu.com/explore/65a1b2c3000000001e02a3b4');

      expect(
        adapter.extractPublishedUrl(
          new URL(
            'https://www.xiaohongshu.com/discovery/item/65a1b2c3000000001e02a3b4/?app_platform=web',
          ),
          doc,
        ),
      ).toBe('https://www.xiaohongshu.com/discovery/item/65a1b2c3000000001e02a3b4');
    });

    it('rejects creator draft URLs, non-note pages, http URLs, and non-default ports', () => {
      const adapter = createXiaohongshuAdapter();
      const doc = document.implementation.createHTMLDocument('小红书');

      const rejected = [
        'https://creator.xiaohongshu.com/publish/publish',
        'https://creator.xiaohongshu.com/publish/update/65a1b2c3000000001e02a3b4',
        'https://www.xiaohongshu.com/explore',
        'https://www.xiaohongshu.com/explore/recommend',
        'http://www.xiaohongshu.com/explore/65a1b2c3000000001e02a3b4',
        'https://www.xiaohongshu.com:8443/explore/65a1b2c3000000001e02a3b4',
      ];

      for (const raw of rejected) {
        expect(adapter.extractPublishedUrl(new URL(raw), doc), raw).toBeNull();
      }
    });
  });
});
