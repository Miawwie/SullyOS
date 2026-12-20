import React, { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { useOS } from '../context/OSContext';
import { AppID as ShortcutAppID, Worldbook, WorldbookDepthRole, WorldbookPosition, WorldbookSelectiveLogic } from '../types';
import Modal from '../components/os/Modal';
import { Books, CaretRight, Check, FolderSimplePlus, Info, ListChecks, Plus, BookOpen, DownloadSimple, Trash, UploadSimple, WarningCircle, X } from '@phosphor-icons/react';
import {
    buildWorldbookCatalog,
    computeWorldbookGroupMembershipChanges,
    normalizeWorldbookGroup,
    parseStandardWorldbook,
    resolveWorldbookCategoryMeta,
    serializeSullyWorldbook,
    splitWorldbookKeywords,
    WORLDBOOK_DEFAULT_CATEGORY,
    WORLDBOOK_POSITION_DESCRIPTIONS,
    WORLDBOOK_POSITION_LABELS,
    WORLDBOOK_ROLE_LABELS,
    type WorldbookPackage,
} from '../utils/worldbook';
import { confirmExportSafety } from '../utils/exportGuard';
import { shareOrDownloadFile } from '../utils/shareExport';
import { readShareFile } from '../utils/pngShare';
import { decodeTextFile } from '../utils/vrWorld/decodeText';
import { trackEvent } from '../utils/analytics';
import { summarizeWorldbookScenes, type WorldbookScenes } from '../utils/worldbookScenes';
import WorldbookSceneEditor from '../components/worldbook/WorldbookSceneEditor';
import { useAppShortcut } from '../utils/appShortcutLaunch';
import { useConfirmDialog } from '../hooks/useConfirmDialog';
import Switch from '../components/os/Switch';
import './worldbookLibrary.css';
import BackButton from '../components/os/BackButton';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

const WorldbookApp: React.FC = () => {
  const { t } = useLanguage();
    const { closeApp, worldbooks, addWorldbook, updateWorldbook, updateWorldbooks, deleteWorldbook, deleteWorldbooks, addToast } = useOS();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });

    // View State
    const [isEditing, setIsEditing] = useState(false);
    const [editingBook, setEditingBook] = useState<Worldbook | null>(null);
    const [savingEntry, setSavingEntry] = useState(false);
    const importingDocument = useRef<{ format: 'TXT' | 'DOCX'; saving: boolean } | null>(null);
    const abandonDocument = () => {
        if (importingDocument.current) {
            if (!importingDocument.current.saving) trackEvent('世界书文档导入', { 格式: importingDocument.current.format, 结果: '放弃' });
            importingDocument.current = null;
        }
    };
    useLayoutEffect(() => abandonDocument, []);
    const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
    const [collapsedOuterGroups, setCollapsedOuterGroups] = useState<Set<string>>(new Set());
    const [previewBookId, setPreviewBookId] = useState<string | null>(null);

    useAppShortcut(ShortcutAppID.Worldbook, intent => {
        abandonDocument();
        const target = worldbooks.find(book => book.id === intent.resourceId);
        setIsEditing(false);
        setIsSelecting(false);
        setPreviewBookId(target?.id || null);
        if (target) {
            setExpandedCategory(target.category || WORLDBOOK_DEFAULT_CATEGORY);
            const g = normalizeWorldbookGroup(target.group);
            if (g) {
                setCollapsedOuterGroups(prev => {
                    const next = new Set(prev);
                    next.delete(`group:${g}`);
                    return next;
                });
            }
        }
        if (intent.resourceId && !target) addToast(t('auto_46dedf73'), 'error');
    });

    const [categoryPages, setCategoryPages] = useState<Record<string, number>>({});
    const [isSelecting, setIsSelecting] = useState(false);
    const [selectedBookIds, setSelectedBookIds] = useState<Set<string>>(new Set());

    // 整本世界书编辑弹窗
    const [groupEditor, setGroupEditor] = useState<{
        category: string;
        name: string;
        outerGroup: string;
        mode: 'keep' | 'constant' | 'keyword';
        scenesMode: 'keep' | 'set';
        scenes: WorldbookScenes;
    } | null>(null);
    const [savingGroup, setSavingGroup] = useState(false);

    // 外层分组（将多本世界书归入一组）编辑弹窗
    const [folderEditor, setFolderEditor] = useState<{
        mode: 'create' | 'edit';
        previousName?: string;
        name: string;
        selectedCategories: Set<string>;
    } | null>(null);
    const [savingFolder, setSavingFolder] = useState(false);

    const [togglingBusy, setTogglingBusy] = useState(false);
    const [deletingBooks, setDeletingBooks] = useState(false);
    const PAGE_SIZE = 12;

    // Edit Form State
    const [tempTitle, setTempTitle] = useState('');
    const [tempContent, setTempContent] = useState('');
    const [tempCategory, setTempCategory] = useState('');
    const [showCategoryPicker, setShowCategoryPicker] = useState(false);
    const [showImportConfirm, setShowImportConfirm] = useState(false);
    const importRef = useRef<HTMLInputElement>(null);
    // 编辑页会整页替换列表，列表卸载后滚动位置会丢；进编辑页前记下，回来时还原，免得每次都回到顶部。
    const listScrollRef = useRef<HTMLDivElement>(null);
    const listScrollTopRef = useRef(0);
    useLayoutEffect(() => {
        if (!isEditing && listScrollRef.current) listScrollRef.current.scrollTop = listScrollTopRef.current;
    }, [isEditing]);
    const openEditor = () => {
        listScrollTopRef.current = listScrollRef.current?.scrollTop ?? 0;
        setIsEditing(true);
    };
    const [tempEnabled, setTempEnabled] = useState(true);
    const [tempConstant, setTempConstant] = useState(true);
    const [tempKeywords, setTempKeywords] = useState('');
    const [tempSecondaryKeywords, setTempSecondaryKeywords] = useState('');
    const [tempSelectiveLogic, setTempSelectiveLogic] = useState<WorldbookSelectiveLogic>(0);
    const [tempPosition, setTempPosition] = useState<WorldbookPosition>(1);
    const [tempDepth, setTempDepth] = useState(4);
    const [tempRole, setTempRole] = useState<WorldbookDepthRole>(0);
    const [tempOrder, setTempOrder] = useState(100);
    const [tempScanDepth, setTempScanDepth] = useState(4);
    const [tempUseProbability, setTempUseProbability] = useState(false);
    const [tempProbability, setTempProbability] = useState(100);
    const [tempCaseSensitive, setTempCaseSensitive] = useState(false);
    const [tempWholeWords, setTempWholeWords] = useState(false);
    const [tempScenes, setTempScenes] = useState<WorldbookScenes>(undefined);

    const catalog = useMemo(() => buildWorldbookCatalog(worldbooks), [worldbooks]);
    const categoryNames = useMemo(() => catalog.packages.map(pkg => pkg.category), [catalog.packages]);
    const outerGroupNames = catalog.groupNames;

    // 编辑页「已有世界书」建议列表：随输入实时过滤。
    // 不能用原生 datalist —— 候选一多，移动端 WebView 会把候选渲染成撑爆屏幕、无法滚动的巨型下拉。
    const filteredCategorySuggestions = useMemo(() => {
        const query = tempCategory.trim().toLowerCase();
        if (!query) return categoryNames;
        return categoryNames.filter(cat => cat.toLowerCase().includes(query));
    }, [categoryNames, tempCategory]);

    const handleCreate = (content = '') => {
        setEditingBook(null);
        setTempTitle('');
        setTempContent(content);
        setTempCategory('');
        setTempEnabled(true);
        setTempConstant(true);
        setTempKeywords('');
        setTempSecondaryKeywords('');
        setTempSelectiveLogic(0);
        setTempPosition(1);
        setTempDepth(4);
        setTempRole(0);
        setTempOrder(100);
        setTempScanDepth(4);
        setTempUseProbability(false);
        setTempProbability(100);
        setTempCaseSensitive(false);
        setTempWholeWords(false);
        setTempScenes(undefined);
        setShowCategoryPicker(false);
        openEditor();
        trackEvent('打开世界书编辑页', { mode: 'create' });
    };

    const handleEdit = (book: Worldbook) => {
        abandonDocument();
        setEditingBook(book);
        setTempTitle(book.title);
        setTempContent(book.content);
        setTempCategory(book.category || '');
        setTempEnabled(!book.disable);
        setTempConstant(book.constant ?? !(book.key && book.key.length > 0));
        setTempKeywords((book.key || []).join(', '));
        setTempSecondaryKeywords((book.keysecondary || []).join(', '));
        setTempSelectiveLogic(book.selectiveLogic ?? 0);
        setTempPosition(book.position ?? 1);
        setTempDepth(book.depth ?? 4);
        setTempRole(book.role ?? 0);
        setTempOrder(book.order ?? 100);
        setTempScanDepth(book.scanDepth ?? 4);
        setTempUseProbability(book.useProbability === true);
        setTempProbability(book.probability ?? 100);
        setTempCaseSensitive(book.caseSensitive === true);
        setTempWholeWords(book.matchWholeWords === true);
        setTempScenes(book.scenes);
        setShowCategoryPicker(false);
        openEditor();
        trackEvent('打开世界书编辑页', { mode: 'edit' });
    };

    const handleSave = async () => {
        if (!tempTitle.trim()) {
            addToast(t('auto_901722e5'), 'error');
            return;
        }

        const category = tempCategory.trim() || WORLDBOOK_DEFAULT_CATEGORY;
        const primaryKeywords = splitWorldbookKeywords(tempKeywords);
        const secondaryKeywords = splitWorldbookKeywords(tempSecondaryKeywords);
        if (!tempConstant && primaryKeywords.length === 0) {
            addToast(t('auto_d485e010'), 'error');
            return;
        }
        const entryConfig = {
            disable: !tempEnabled,
            constant: tempConstant,
            key: primaryKeywords,
            keysecondary: secondaryKeywords,
            selective: secondaryKeywords.length > 0,
            selectiveLogic: tempSelectiveLogic,
            position: tempPosition,
            depth: Math.max(0, Math.floor(tempDepth || 0)),
            role: tempRole,
            order: Number.isFinite(tempOrder) ? tempOrder : 100,
            scanDepth: Math.max(0, Math.floor(tempScanDepth || 0)),
            useProbability: tempUseProbability,
            probability: Math.max(0, Math.min(100, tempProbability || 0)),
            caseSensitive: tempCaseSensitive,
            matchWholeWords: tempWholeWords,
            scenes: tempScenes,
        };
        const targetMeta = resolveWorldbookCategoryMeta(worldbooks, category);

        if (editingBook) {
            const movedBook = (editingBook.category || WORLDBOOK_DEFAULT_CATEGORY) !== category;
            await updateWorldbook(editingBook.id, {
                title: tempTitle,
                content: tempContent,
                category,
                ...entryConfig,
                ...(movedBook ? { group: targetMeta.group, bookDisabled: targetMeta.bookDisabled ?? false } : {}),
            });
            addToast(t('auto_abc78c2e'), 'success');
        } else {
            const newBook: Worldbook = {
                id: `wb-${Date.now()}`,
                title: tempTitle,
                content: tempContent,
                category,
                ...targetMeta,
                ...entryConfig,
                createdAt: Date.now(),
                updatedAt: Date.now(),
            };
            const draft = importingDocument.current;
            if (draft) draft.saving = true;
            setSavingEntry(true);
            try {
                await addWorldbook(newBook);
            } catch {
                if (draft) {
                    draft.saving = false;
                    trackEvent('世界书文档导入', { 格式: draft.format, 结果: '失败', 原因: '写入失败' });
                }
                addToast(t('auto_8f8268d8'), 'error');
                return;
            } finally {
                setSavingEntry(false);
            }
            if (draft) {
                trackEvent('世界书文档导入', { 格式: draft.format, 结果: '保存' });
                trackEvent('导入世界书文件');
                if (draft === importingDocument.current) importingDocument.current = null;
            }
            addToast(t('auto_93b15c8a'), 'success');
        }
        setIsEditing(false);
    };

    const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        event.target.value = '';
        abandonDocument();
        const format = /\.docx$/i.test(file.name) ? 'DOCX' : /\.txt$/i.test(file.name) ? 'TXT' : null;
        if (format) {
            const attempt = { format, saving: false } as const;
            importingDocument.current = attempt;
            trackEvent('选择世界书文档', { 格式: format });
            try {
                const content = format === 'TXT'
                    ? (await decodeTextFile(file)).text
                    : await (await import('../utils/docxText')).extractDocxText(file);
                if (importingDocument.current !== attempt) return;
                if (!content.trim()) {
                    importingDocument.current = null;
                    trackEvent('世界书文档导入', { 格式: format, 结果: '失败', 原因: '无正文' });
                    addToast(t('auto_f90f8066'), 'error');
                    return;
                }
                handleCreate(content);
            } catch {
                if (importingDocument.current !== attempt) return;
                importingDocument.current = null;
                trackEvent('世界书文档导入', { 格式: format, 结果: '失败', 原因: '读取失败' });
                addToast(t('auto_e8d0e1ed').split('{format}').join(String(format)), 'error');
            }
            return;
        }
        try {
            const source = await readShareFile(file, 'worldbook');
            const text = await source.text();
            const category = source.name.replace(/\.json$/i, '').trim() || '导入世界书';
            const targetMeta = resolveWorldbookCategoryMeta(worldbooks, category);
            const imported = parseStandardWorldbook(text, category).map(book => ({ ...book, ...targetMeta }));
            for (const book of imported) await addWorldbook(book);
            trackEvent('导入世界书文件');
            addToast(t('auto_4bc89fa2').split('{length}').join(String(imported.length)), 'success');
            setExpandedCategory(category);
        } catch (error: any) {
            addToast(error?.message || t('auto_ab7774ba'), 'error');
        }
    };

    const confirmImport = () => {
        setShowImportConfirm(false);
        importRef.current?.click();
    };

    const handleExportGroup = async (event: React.MouseEvent, category: string, books: Worldbook[]) => {
        event.stopPropagation();
        const json = serializeSullyWorldbook(books);
        // 导出前明文密钥体检 + 二次确认（世界书正常不含密钥 → 提示「安全，可分享」）。
        if (!(await confirmExportSafety(JSON.parse(json)))) return;
        const safeName = category.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').trim() || 'worldbook';
        // 原生 / WebView 壳里 `<a download>` 常常点了没反应，强制先拉起分享面板，兜底才走下载。
        const result = await shareOrDownloadFile({
            card: { kind: 'worldbook', title: category },
            content: json,
            fileName: `${safeName}.json`,
            mimeType: 'application/json;charset=utf-8',
            shareTitle: `导出世界书「${category}」`,
        });
        if (result === 'cancelled') return;
        const verb = result === 'shared' ? '已调起分享' : '已导出';
        addToast(t('auto_d55f1ae3').split('{verb}').join(String(verb)).split('{category}').join(String(category)).split('{length}').join(String(books.length)), 'success');
        trackEvent('导出分组为标准世界书', { 格式: '糯米机 v1' });
    };

    const requestDelete = async (e: React.MouseEvent, book: Worldbook) => {
        e.stopPropagation();
        const ok = await requestConfirm({
            title: tx('删除词条「{title}」？', { title: book.title }),
            message: tx('此操作无法撤销。'),
            confirmText: '删除',
            variant: 'danger',
        });
        if (!ok) return;
        await deleteWorldbook(book.id);
    };

    const leaveSelectionMode = () => {
        setIsSelecting(false);
        setSelectedBookIds(new Set());
    };

    const toggleBookSelection = (id: string) => {
        setSelectedBookIds(current => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleSelectAll = () => {
        setSelectedBookIds(current => current.size === worldbooks.length
            ? new Set()
            : new Set(worldbooks.map(book => book.id)));
    };

    // 「删除整本」和多选删除共用：传了 packageName 就是删一整本，标题按整本写
    const requestBulkDelete = async (ids: string[], packageName?: string) => {
        if (ids.length === 0) return;
        if (deletingBooks) return;
        const ok = await requestConfirm({
            title: packageName ? tx('删除世界书「{packageName}」？', { packageName }) : tx('删除选中的 {length} 条词条？', { length: ids.length }),
            message: packageName
                ? tx('整本 {length} 条词条会一起删除，并从已挂载的角色中移除，无法撤销。', { length: ids.length })
                : tx('会同时从已挂载的角色中移除，无法撤销。'),
            confirmText: '删除',
            variant: 'danger',
        });
        if (!ok) return;
        setDeletingBooks(true);
        try {
            await deleteWorldbooks(ids);
        } catch (error: any) {
            addToast(error?.message || t('auto_944d8d3a'), 'error');
            return;
        } finally { setDeletingBooks(false); }
        leaveSelectionMode();
        addToast(t('auto_bec58cbd').split('{length}').join(String(ids.length)), 'success');
    };

    const saveGroup = async () => {
        if (!groupEditor || savingGroup) return;
        const name = groupEditor.name.trim();
        if (!name) { addToast(t('auto_3f5ccba8'), 'error'); return; }
        if (name !== groupEditor.category && categoryNames.includes(name)) {
            addToast(t('auto_0df3cd62'), 'error'); return;
        }
        const pkg = catalog.packages.find(item => item.category === groupEditor.category);
        const books = pkg?.books || [];
        if (groupEditor.mode === 'keyword' && books.some(book => !book.key?.length)) {
            addToast(t('auto_f28359b7'), 'error'); return;
        }
        const nextOuterGroup = normalizeWorldbookGroup(groupEditor.outerGroup);
        setSavingGroup(true);
        try {
            await updateWorldbooks(books.map(book => book.id), {
                category: name,
                group: nextOuterGroup,
                ...(groupEditor.mode === 'keep' ? {} : { constant: groupEditor.mode === 'constant' }),
                ...(groupEditor.scenesMode === 'keep' ? {} : { scenes: groupEditor.scenes }),
            });
            setExpandedCategory(name);
            setGroupEditor(null);
            addToast(t('auto_a98e2a14'), 'success');
        } catch (error: any) { addToast(error?.message || t('auto_40525a73'), 'error'); }
        finally { setSavingGroup(false); }
    };

    const openCreateFolderModal = () => {
        setFolderEditor({
            mode: 'create',
            name: '',
            selectedCategories: new Set(),
        });
    };

    const openEditFolderModal = (groupName: string) => {
        const selected = new Set(
            catalog.packages.filter(pkg => pkg.group === groupName).map(pkg => pkg.category),
        );
        setFolderEditor({
            mode: 'edit',
            previousName: groupName,
            name: groupName,
            selectedCategories: selected,
        });
    };

    const toggleFolderCategory = (category: string) => {
        setFolderEditor(current => {
            if (!current) return null;
            const next = new Set(current.selectedCategories);
            if (next.has(category)) next.delete(category);
            else next.add(category);
            return { ...current, selectedCategories: next };
        });
    };

    const saveFolder = async () => {
        if (!folderEditor || savingFolder) return;
        const name = folderEditor.name.trim();
        if (!name) {
            addToast(t('auto_79c1d3a7'), 'error');
            return;
        }
        if ((folderEditor.mode === 'create' || name !== folderEditor.previousName) && outerGroupNames.includes(name)) {
            addToast(t('auto_d786ffb9'), 'error');
            return;
        }
        if (folderEditor.selectedCategories.size === 0) {
            addToast(t('auto_9ff11d65'), 'error');
            return;
        }
        const changes = computeWorldbookGroupMembershipChanges(
            catalog.packages,
            name,
            folderEditor.selectedCategories,
            folderEditor.previousName,
        );
        setSavingFolder(true);
        try {
            for (const change of changes) {
                await updateWorldbooks(change.ids, { group: change.group });
            }
            trackEvent('保存世界书分组', { 动作: folderEditor.mode === 'create' ? '新建' : '编辑' });
            setFolderEditor(null);
            addToast(t('auto_80dd502a').split('{name}').join(String(name)), 'success');
        } catch (error: any) {
            addToast(error?.message || t('auto_34cbbfd5'), 'error');
        } finally {
            setSavingFolder(false);
        }
    };

    const handleDissolveGroup = async (event: React.MouseEvent, groupName: string, packageCount: number) => {
        event.stopPropagation();
        const ok = await requestConfirm({
            title: tx('解散分组「{groupName}」？', { groupName }),
            message: tx('组内的 {packageCount} 本世界书将退回「未分组」，世界书内容、开关状态和角色挂载都会保留。', { packageCount }),
            confirmText: tx('确认解散'),
            variant: 'warning',
        });
        if (!ok) return;
        const changes = computeWorldbookGroupMembershipChanges(catalog.packages, '', [], groupName);
        setSavingFolder(true);
        try {
            for (const change of changes) {
                await updateWorldbooks(change.ids, { group: change.group });
            }
            if (folderEditor?.previousName === groupName) setFolderEditor(null);
            trackEvent('保存世界书分组', { 动作: '解散' });
            addToast(t('auto_5069d055').split('{groupName}').join(String(groupName)), 'success');
        } catch (error: any) {
            addToast(error?.message || t('auto_abff233f'), 'error');
        } finally {
            setSavingFolder(false);
        }
    };

    const handleToggleOuterGroup = async (
        event: React.MouseEvent,
        packages: WorldbookPackage<Worldbook>[],
        currentlyAnyEnabled: boolean,
    ) => {
        event.stopPropagation();
        if (togglingBusy) return;
        const ids = packages.flatMap(pkg => pkg.books.map(book => book.id));
        if (ids.length === 0) return;
        const nextBookDisabled = currentlyAnyEnabled;
        setTogglingBusy(true);
        try {
            await updateWorldbooks(ids, { bookDisabled: nextBookDisabled });
            trackEvent('切换世界书启用状态', { 范围: '分组', 状态: nextBookDisabled ? '关' : '开' });
        } catch (error: any) {
            addToast(error?.message || t('auto_ca1ac6d1'), 'error');
        } finally {
            setTogglingBusy(false);
        }
    };

    const handleTogglePackage = async (event: React.MouseEvent, pkg: WorldbookPackage<Worldbook>) => {
        event.stopPropagation();
        if (togglingBusy) return;
        const ids = pkg.books.map(book => book.id);
        if (ids.length === 0) return;
        const nextBookDisabled = !pkg.bookDisabled;
        setTogglingBusy(true);
        try {
            await updateWorldbooks(ids, { bookDisabled: nextBookDisabled });
            trackEvent('切换世界书启用状态', { 范围: '整本', 状态: nextBookDisabled ? '关' : '开' });
        } catch (error: any) {
            addToast(error?.message || t('auto_fd687083'), 'error');
        } finally {
            setTogglingBusy(false);
        }
    };

    const handleToggleEntry = async (event: React.MouseEvent, book: Worldbook) => {
        event.stopPropagation();
        if (togglingBusy) return;
        const nextDisable = !book.disable;
        setTogglingBusy(true);
        try {
            await updateWorldbook(book.id, { disable: nextDisable });
            trackEvent('切换世界书启用状态', { 范围: '单条', 状态: nextDisable ? '关' : '开' });
        } catch (error: any) {
            addToast(error?.message || t('auto_d473141f'), 'error');
        } finally {
            setTogglingBusy(false);
        }
    };

    const toggleOuterGroupCollapse = (sectionKey: string) => {
        setCollapsedOuterGroups(prev => {
            const next = new Set(prev);
            if (next.has(sectionKey)) next.delete(sectionKey);
            else next.add(sectionKey);
            return next;
        });
    };

    const toggleCategory = (cat: string) => {
        setExpandedCategory(expandedCategory === cat ? null : cat);
    };

    const setCategoryPage = (cat: string, page: number) => {
        setCategoryPages(prev => ({ ...prev, [cat]: page }));
    };

    const togglePreview = (id: string) => {
        setPreviewBookId(previewBookId === id ? null : id);
    };

    const renderWorldbookPackage = (pkg: WorldbookPackage<Worldbook>) => {
        const { category, books, bookDisabled } = pkg;
        const totalPages = Math.max(1, Math.ceil(books.length / PAGE_SIZE));
        const currentPage = Math.min(categoryPages[category] || 1, totalPages);
        const pagedBooks = books.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
        const isExpanded = expandedCategory === category;

        return (
            <div key={category} className="wb-book">
                <div className="wb-book-head">
                    <button type="button" className="wb-book-title" aria-expanded={isExpanded} onClick={() => toggleCategory(category)}>
                        <BookOpen size={22} weight="duotone" aria-hidden="true" />
                        <span>
                            <b>{category}</b>
                            <small>{tx('{length} 条词条', { length: books.length })}{bookDisabled && t('auto_6e22179a')}</small>
                        </span>
                        <CaretRight size={15} className={isExpanded ? 'rotate-90' : ''} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={(event) => handleExportGroup(event, category, books)}
                        className="wb-export"
                        title={t('auto_2fdb6d22')}
                    >
                        <DownloadSimple size={15} weight="bold" />
                    </button>
                    {!isSelecting && (
                        <Switch
                            size="sm"
                            checked={!bookDisabled}
                            disabled={togglingBusy}
                            aria-label={t('auto_140b2ac9').split('{category}').join(String(category))}
                            onChange={(_next, event) => void handleTogglePackage(event, pkg)}
                        />
                    )}
                </div>

                {!isSelecting && (
                    <div className="flex justify-end gap-3 px-2 pt-1">
                        <button
                            type="button"
                            className="wb-book-command"
                            onClick={() => setGroupEditor({
                                category,
                                name: category,
                                outerGroup: pkg.group || '',
                                mode: 'keep',
                                scenesMode: 'keep',
                                scenes: undefined,
                            })}
                        >{t('auto_3ffe2fdf')}</button>
                        <button
                            type="button"
                            className="wb-book-command"
                            onClick={() => void requestBulkDelete(books.map(book => book.id), category)}
                        >{t('auto_6d4ec7db')}</button>
                    </div>
                )}

                {/* Entries inside this Worldbook */}
                <div hidden={!isExpanded} className="space-y-2.5 mt-2.5">
                    {pagedBooks.map(book => (
                        <div key={book.id} className={`backdrop-blur-md rounded-2xl border shadow-sm transition-all group relative overflow-hidden ${book.disable || bookDisabled ? 'bg-slate-50/70 border-slate-200/60' : 'bg-white/85 border-slate-100 hover:shadow-md'}`}>
                            <div
                                onClick={() => isSelecting ? toggleBookSelection(book.id) : togglePreview(book.id)}
                                className="p-3.5 cursor-pointer flex justify-between items-start gap-2"
                            >
                                {isSelecting && (
                                    <span className={`w-5 h-5 mt-0.5 mr-1 shrink-0 rounded-md border flex items-center justify-center transition-colors ${selectedBookIds.has(book.id) ? 'bg-primary border-primary text-white' : 'bg-white border-slate-300 text-transparent'}`}>
                                        <Check size={13} weight="bold" />
                                    </span>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <div className={`w-1.5 h-1.5 rounded-full ${previewBookId === book.id ? 'bg-primary/70' : 'bg-slate-300'}`} />
                                        <h4 className={`text-sm font-bold truncate transition-colors ${book.disable || bookDisabled ? 'text-slate-400' : previewBookId === book.id ? 'text-primary' : 'text-slate-700'}`}>{book.title}</h4>
                                    </div>
                                    <div className="text-[10px] text-slate-400 pl-3.5">{tx('更新于')}{' '}{new Date(book.updatedAt).toLocaleDateString()}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 mt-2 pl-3.5">
                                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${book.disable ? 'bg-slate-200 text-slate-500' : bookDisabled ? 'bg-amber-50 text-amber-600' : 'bg-primary/10 text-primary'}`}>
                                            {book.disable ? t('auto_83277c7e') : bookDisabled ? t('auto_a3589e2a') : (book.constant ?? !(book.key && book.key.length > 0)) ? t('auto_08a4dc38') : t('auto_cc1b21e8')}
                                        </span>
                                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-100/80 text-slate-400">
                                            {WORLDBOOK_POSITION_LABELS[book.position ?? 1]}
                                        </span>
                                        {(() => {
                                            const sceneKind = summarizeWorldbookScenes(book.scenes).kind;
                                            if (sceneKind === 'all') return null;
                                            return sceneKind === 'none'
                                                ? <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-600">{t('auto_6752bf83')}</span>
                                                : <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-100/80 text-slate-400">{t('auto_995911b0')}</span>;
                                        })()}
                                    </div>
                                </div>

                                {!isSelecting && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); handleEdit(book); }}
                                            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-primary transition-colors"
                                            title={t('auto_a7f814c0')}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" /></svg>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => requestDelete(e, book)}
                                            className="p-1.5 rounded-full hover:bg-red-50 text-slate-300 hover:text-red-500 transition-colors"
                                            title={t('auto_3755f56f')}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>
                                        </button>
                                        <Switch
                                            size="sm"
                                            checked={!book.disable}
                                            disabled={togglingBusy}
                                            aria-label={t('auto_1c4c88ac').split('{title}').join(String(book.title))}
                                            onChange={(_next, e) => void handleToggleEntry(e, book)}
                                        />
                                    </div>
                                )}
                            </div>

                            {previewBookId === book.id && (
                                <div className="px-4 pb-4 pt-0 animate-fade-in">
                                    <div className="h-px w-full bg-gradient-to-r from-transparent via-slate-200 to-transparent mb-3" />
                                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap font-light select-text">
                                        {book.content || <span className="italic text-slate-400">{t('auto_41dc0b19')}</span>}
                                    </p>
                                </div>
                            )}
                        </div>
                    ))}

                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2 pt-1 pb-1 select-none">
                            <button
                                type="button"
                                onClick={() => setCategoryPage(category, currentPage - 1)}
                                disabled={currentPage <= 1}
                                className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/80 border border-slate-200/70 text-slate-500 shadow-sm active:scale-95 transition-transform disabled:opacity-40 disabled:active:scale-100"
                            >{t('auto_b41561d8')}</button>
                            <span className="text-[11px] font-mono text-slate-400 min-w-[3rem] text-center">{currentPage} / {totalPages}</span>
                            <button
                                type="button"
                                onClick={() => setCategoryPage(category, currentPage + 1)}
                                disabled={currentPage >= totalPages}
                                className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/80 border border-slate-200/70 text-slate-500 shadow-sm active:scale-95 transition-transform disabled:opacity-40 disabled:active:scale-100"
                            >{t('auto_67a246a3')}</button>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    // EDIT MODAL (Full Screen Overlay Style)
    if (isEditing) {
        return (
            <div className="h-full w-full bg-[#f5f6fa] flex flex-col font-sans animate-fade-in">
                <div className="bg-white/90 backdrop-blur-xl border-b border-slate-200/70 shrink-0 z-20" style={{ paddingTop: 'var(--chrome-top)' }}>
                    <div className="h-16 max-w-2xl mx-auto w-full flex items-center justify-between px-5">
                        <button disabled={savingEntry} onClick={() => { abandonDocument(); setIsEditing(false); }} className="px-3 py-2 -ml-3 rounded-xl text-slate-500 font-semibold text-sm hover:bg-slate-100 active:scale-95 transition-all">{t('cancel')}</button>
                        <div className="text-center">
                            <div className="text-[10px] font-bold tracking-[0.16em] text-primary/70 uppercase">Worldbook</div>
                            <div className="text-sm font-bold text-slate-800 mt-0.5">{editingBook ? t('auto_0d55bad7') : t('auto_d4dfcf7c')}</div>
                        </div>
                        <button disabled={savingEntry} onClick={handleSave} className="px-4 py-2 -mr-1 bg-primary text-white rounded-xl text-xs font-bold shadow-sm shadow-primary/20 active:scale-95 transition-all hover:bg-primary/90">{savingEntry ? t('auto_6644f061') : t('save')}</button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    <div className="w-full max-w-2xl mx-auto px-5 py-5 pb-10 space-y-4">
                        <div className="bg-white rounded-[1.5rem] border border-slate-200/70 p-5 shadow-sm shadow-slate-200/40 space-y-4">
                            <div>
                                <div className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">{t('auto_41654e02')}</div>
                                <p className="text-[10px] text-slate-400 mt-1">{t('auto_0b163c7f')}</p>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 mb-2 block">{t('auto_748d7dc7')}</label>
                                <input
                                    value={tempTitle}
                                    onChange={e => setTempTitle(e.target.value)}
                                    placeholder={t('auto_ee5d3f8b')}
                                    className="w-full text-base font-bold text-slate-800 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 mb-2 block">{t('auto_206d3dbd')}</label>
                                <input
                                    value={tempCategory}
                                    onChange={e => setTempCategory(e.target.value)}
                                    placeholder={t('auto_8fa55bca')}
                                    className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                />
                                {categoryNames.length > 0 && (
                                    <div className="mt-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowCategoryPicker(v => !v)}
                                            className="flex items-center gap-1.5 text-[11px] font-bold text-primary px-1 py-1 active:scale-95 transition-transform"
                                        >
                                            <span className={`transition-transform duration-200 inline-block ${showCategoryPicker ? 'rotate-90' : ''}`}>
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3"><path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" /></svg>
                                            </span>{tx('选择已有世界书 ({length})', { length: categoryNames.length })}</button>
                                        {showCategoryPicker && (
                                            <div className="mt-1.5 max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2 flex flex-wrap gap-1.5 overscroll-contain">
                                                {filteredCategorySuggestions.length === 0 ? (
                                                    <span className="text-[10px] text-slate-400 px-1 py-0.5">{tx('没有匹配「{p}」的世界书，保存后将新建。', { p: tempCategory.trim() })}</span>
                                                ) : (
                                                    filteredCategorySuggestions.map(cat => (
                                                        <button
                                                            key={cat}
                                                            type="button"
                                                            onClick={() => { setTempCategory(cat); setShowCategoryPicker(false); }}
                                                            className={`max-w-full truncate text-[11px] px-2.5 py-1 rounded-full border transition-colors active:scale-95 ${tempCategory.trim() === cat ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:border-primary/50'}`}
                                                        >
                                                            {cat}
                                                        </button>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                                <p className="text-[10px] text-slate-400 mt-1.5 px-1">{t('auto_fa48d27b')}</p>
                            </div>
                        </div>

                        <div className="bg-white rounded-[1.5rem] border border-slate-200/70 p-5 shadow-sm shadow-slate-200/40 space-y-5">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <div className="text-xs font-bold text-slate-700">{t('auto_9aff7a25')}</div>
                                    <p className="text-[10px] text-slate-400 mt-1">{t('auto_5040b10a')}</p>
                                </div>
                                <Switch checked={tempEnabled} onChange={setTempEnabled} aria-label={t('auto_9aff7a25')} />
                            </div>

                            <div className="border-t border-slate-100 pt-4">
                                <WorldbookSceneEditor value={tempScenes} onChange={setTempScenes} />
                            </div>

                            <div className="border-t border-slate-100 pt-4">
                                <label className="text-[11px] font-bold text-slate-400 uppercase mb-2 block tracking-[0.12em]">{t('auto_f67f1852')}</label>
                                <div className="flex items-center justify-between gap-4 py-2">
                                    <div>
                                        <div className="text-sm font-semibold text-slate-700">{t('auto_2e1181cb')}</div>
                                        <p className="mt-1 text-[10px] text-slate-400">{t('auto_018a4577')}</p>
                                    </div>
                                    <Switch checked={!tempConstant} onChange={next => setTempConstant(!next)} aria-label={t('auto_2e1181cb')} />
                                </div>
                                <p className={`text-[10px] leading-relaxed mt-1 ${tempConstant ? 'text-slate-400' : 'text-primary'}`}>
                                    {tempConstant
                                        ? t('auto_48e64709')
                                        : t('auto_6a40ff6f')}
                                </p>
                            </div>

                            {!tempConstant && (
                                <div className="space-y-4 animate-fade-in">
                                    <div>
                                        <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_8ad64c89')}</label>
                                        <input
                                            value={tempKeywords}
                                            onChange={e => setTempKeywords(e.target.value)}
                                            placeholder={t('auto_d19233bc')}
                                            className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_d5965445')}</label>
                                        <input
                                            value={tempSecondaryKeywords}
                                            onChange={e => setTempSecondaryKeywords(e.target.value)}
                                            placeholder={t('auto_0a290bab')}
                                            className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                        />
                                    </div>
                                    {splitWorldbookKeywords(tempSecondaryKeywords).length > 0 && (
                                        <div>
                                            <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_9b0703bf')}</label>
                                            <select
                                                value={tempSelectiveLogic}
                                                onChange={e => setTempSelectiveLogic(Number(e.target.value) as WorldbookSelectiveLogic)}
                                                className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                            >
                                                <option value={0}>{t('auto_9cc1604b')}</option>
                                                <option value={3}>{t('auto_b44217b3')}</option>
                                                <option value={2}>{t('auto_fa96cb88')}</option>
                                                <option value={1}>{t('auto_dbb83a38')}</option>
                                            </select>
                                        </div>
                                    )}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="flex items-center justify-between gap-2 text-xs text-slate-600">{t('auto_e6f5345b')}<Switch size="sm" checked={tempCaseSensitive} onChange={setTempCaseSensitive} aria-label={t('auto_e6f5345b')} />
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-xs text-slate-600">{t('auto_240d02c1')}<Switch size="sm" checked={tempWholeWords} onChange={setTempWholeWords} aria-label={t('auto_240d02c1')} />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_d22014b3')}</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={tempScanDepth}
                                            onChange={e => setTempScanDepth(Number(e.target.value))}
                                            className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-[1.5rem] border border-slate-200/70 p-5 shadow-sm shadow-slate-200/40 space-y-4">
                            <div>
                                <div className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">{t('auto_90928264')}</div>
                                <p className="text-[10px] text-slate-400 mt-1">{t('auto_1874fbc9')}</p>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 mb-2 block">{t('auto_7649917f')}</label>
                                <select
                                    value={tempPosition}
                                    onChange={e => {
                                        const nextPosition = Number(e.target.value) as WorldbookPosition;
                                        setTempPosition(nextPosition);
                                        trackEvent('切换世界书注入位置', { position: nextPosition });
                                    }}
                                    className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                >
                                    {(Object.entries(WORLDBOOK_POSITION_LABELS) as [string, string][]).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}{value === '1' ? t('auto_be45aad6') : ''}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-[10px] leading-relaxed text-slate-400 mt-2 px-1">
                                    {WORLDBOOK_POSITION_DESCRIPTIONS[tempPosition]}
                                </p>
                            </div>

                            {tempPosition === 4 && (
                                <div className="grid grid-cols-2 gap-3 animate-fade-in">
                                    <div>
                                        <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_adb89a99')}</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={tempDepth}
                                            onChange={e => setTempDepth(Number(e.target.value))}
                                            className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                        />
                                        <p className="text-[10px] text-slate-400 mt-1 px-1">{t('auto_450f6afc')}</p>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_669e74ed')}</label>
                                        <select
                                            value={tempRole}
                                            onChange={e => setTempRole(Number(e.target.value) as WorldbookDepthRole)}
                                            className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                        >
                                            {(Object.entries(WORLDBOOK_ROLE_LABELS) as [string, string][]).map(([value, label]) => (
                                                <option key={value} value={value}>{label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-slate-400 mb-2 block">{t('auto_116f2e34')}</label>
                                    <input
                                        type="number"
                                        value={tempOrder}
                                        onChange={e => setTempOrder(Number(e.target.value))}
                                        className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all"
                                    />
                                </div>
                                <div>
                                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-400 mb-2">{t('auto_a0b99ad9')}<Switch size="sm" checked={tempUseProbability} onChange={setTempUseProbability} aria-label={t('auto_a0b99ad9')} />
                                    </div>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        disabled={!tempUseProbability}
                                        value={tempProbability}
                                        onChange={e => setTempProbability(Number(e.target.value))}
                                        className="w-full text-sm text-slate-700 bg-slate-50/80 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all disabled:opacity-40"
                                    />
                                </div>
                            </div>
                            <div className="rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-[10px] leading-relaxed text-primary">
                                <span className="font-bold">{t('auto_eb54731d')}</span>{t('auto_baaec82f')}</div>
                        </div>

                        <div className="bg-white rounded-[1.5rem] border border-slate-200/70 p-5 shadow-sm shadow-slate-200/40">
                            <div className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">{t('auto_962c7335')}</div>
                            <p className="text-[10px] text-slate-400 mt-1 mb-3">{t('auto_5fb798cd')}</p>
                            <textarea
                                value={tempContent}
                                onChange={e => setTempContent(e.target.value)}
                                placeholder={t('auto_6451e8a3')}
                                className="w-full h-80 bg-slate-50/80 border border-slate-200 rounded-2xl p-4 text-sm text-slate-700 leading-relaxed resize-none outline-none focus:bg-white focus:border-primary/60 focus:ring-4 focus:ring-primary/10 transition-all font-mono"
                            />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Library actions are shared by the first-use page and the populated toolbar.
    const hasBooks = catalog.packages.length > 0;
    const libraryActions = (
        <div className="wb-actions">
            <button type="button" className="wb-action wb-primary" title={t('auto_d4dfcf7c')} onClick={() => { abandonDocument(); handleCreate(); }}>
                <Plus size={18} weight="bold" />{' '}{t('auto_d4dfcf7c')}</button>
            <button type="button" className="wb-action wb-secondary" title={t('auto_a964324c')}
                onClick={() => { setShowImportConfirm(true); trackEvent('打开导入世界书弹窗'); }}>
                <UploadSimple size={18} />{' '}{t('auto_0270837c')}</button>
        </div>
    );
    return (
        <div className="wb-library h-full w-full relative overflow-hidden font-sans flex flex-col">
            {confirmDialog}
            <input ref={importRef} type="file" accept=".json,.png,.txt,.docx,application/json,image/png,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={handleImport} />
            <header className="wb-nav" style={{ paddingTop: 'var(--chrome-top)' }}>
                <div className="wb-width wb-nav-inner">
                    <BackButton onClick={closeApp} className="wb-back" />
                    <h1>{t('auto_fb67f57f')}</h1>
                </div>
            </header>

            {isSelecting && (
                <div className="relative z-10 shrink-0 bg-white/90 backdrop-blur-xl border-b border-primary/20 px-5 py-2.5 flex items-center gap-3 shadow-sm">
                    <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="flex items-center gap-2 text-xs font-bold text-primary active:scale-95 transition-transform"
                    >
                        <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${selectedBookIds.size === worldbooks.length ? 'bg-primary border-primary text-white' : 'bg-white border-slate-300 text-transparent'}`}>
                            <Check size={13} weight="bold" />
                        </span>
                        {selectedBookIds.size === worldbooks.length ? t('auto_78fe5b03') : t('auto_3e44b2a9')}
                    </button>
                    <span className="text-[11px] text-slate-400">{tx('已选 {size} / {length}', { size: selectedBookIds.size, length: worldbooks.length })}</span>
                    <button
                        type="button"
                        onClick={() => void requestBulkDelete([...selectedBookIds])}
                        disabled={selectedBookIds.size === 0}
                        className="ml-auto px-3 py-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-red-200 active:scale-95 transition-all disabled:opacity-40 disabled:shadow-none"
                    >
                        <Trash size={14} weight="bold" />{' '}{t('auto_3755f56f')}</button>
                </div>
            )}

            <div ref={listScrollRef} className="min-h-0 flex-1 overflow-y-auto">
              <div className="wb-width wb-content">
                {hasBooks ? (
                    <div className="wb-intro">
                        <h2 className="wb-title">{t('auto_b273b302')}</h2>
                        <p className="wb-count">{tx('{length} 本世界书 · {length2} 条词条', { length: catalog.packages.length, length2: worldbooks.length })}</p>
                        {libraryActions}
                    </div>
                ) : (
                    <section className="wb-empty">
                        <Books size={72} weight="duotone" aria-hidden="true" />
                        <h2 className="wb-title">{t('auto_c44ecf0e')}</h2>
                        <p>{t('auto_2ce25f2e')}</p>
                        {libraryActions}
                    </section>
                )}
                <details className="wb-help">
                    <summary><Info size={18} aria-hidden="true" />{t('auto_15683f6c')}<CaretRight size={16} aria-hidden="true" /></summary>
                    <div>
                        <p><strong>{t('auto_1328ed36')}</strong>{t('auto_9c40ac36')}</p>
                        <p><strong>{t('auto_fff6601e')}</strong>{t('auto_4eb73e3c')}</p>
                        <p><strong>{t('auto_22c78125')}</strong>{t('auto_861cde78')}</p>
                    </div>
                </details>
                {hasBooks && (
                    <div className="wb-list-heading">
                        <h3>{t('auto_ed264e63')}</h3>
                        <div className="wb-tools">
                            {!isSelecting && (
                                <button
                                    type="button"
                                    onClick={openCreateFolderModal}
                                    className="wb-tool"
                                    title={t('auto_2cc953e6')}
                                >
                                    <FolderSimplePlus size={17} />{' '}{t('auto_97d8a6c0')}</button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    if (isSelecting) { leaveSelectionMode(); return; }
                                    setSelectedBookIds(new Set());
                                    setIsSelecting(true);
                                    trackEvent('进入批量管理模式');
                                }}
                                className="wb-tool"
                                aria-pressed={isSelecting}
                                title={isSelecting ? t('auto_48c40e47') : t('auto_df279da7')}
                            >
                                {isSelecting ? <X size={15} weight="bold" /> : <ListChecks size={17} />}
                                {isSelecting ? t('cancel') : t('auto_4989b5cf')}
                            </button>
                        </div>
                    </div>
                )}
                {hasBooks && !catalog.hasNamedGroups && (
                    <div className="space-y-3">
                        {catalog.packages.map(pkg => renderWorldbookPackage(pkg))}
                    </div>
                )}

                {hasBooks && catalog.hasNamedGroups && (
                    <div className="space-y-4">
                        {catalog.groups.map(section => {
                            const isGroupCollapsed = collapsedOuterGroups.has(section.key);
                            return (
                                <section
                                    key={section.key}
                                    data-worldbook-outer-group={section.name}
                                    className="wb-group"
                                >
                                    <div className="wb-group-head">
                                        <button type="button" className="wb-group-title" aria-expanded={!isGroupCollapsed} onClick={() => toggleOuterGroupCollapse(section.key)}>
                                            <CaretRight size={16} className={isGroupCollapsed ? '' : 'rotate-90'} aria-hidden="true" />
                                            <span>{section.name}</span>
                                            <small>{tx('{enabledPackageCount}/{length} 本启用', { enabledPackageCount: section.enabledPackageCount, length: section.packages.length })}</small>
                                        </button>
                                        {!isSelecting && !section.isUngrouped && (
                                            <div className="wb-group-tools">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditFolderModal(section.name)}
                                                    className="wb-book-command"
                                                >{t('auto_24e6cf22')}</button>
                                                <button
                                                    type="button"
                                                    data-dissolve-group={section.name}
                                                    onClick={(e) => void handleDissolveGroup(e, section.name, section.packages.length)}
                                                    className="wb-book-command"
                                                >{t('auto_e00568e8')}</button>
                                                <Switch
                                                    checked={section.anyEnabled}
                                                    disabled={togglingBusy}
                                                    aria-label={t('auto_0f7e7c41').split('{name}').join(String(section.name))}
                                                    onChange={(_next, e) => void handleToggleOuterGroup(e, section.packages, section.anyEnabled)}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    {!isGroupCollapsed && (
                                        <div className="space-y-3 pt-0.5">
                                            {section.packages.map(pkg => renderWorldbookPackage(pkg))}
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                )}
              </div>
            </div>

            {/* Import Notice Modal */}
            <Modal
                isOpen={showImportConfirm}
                title={t('auto_0270837c')}
                onClose={() => setShowImportConfirm(false)}
                footer={
                    <div className="flex gap-3 w-full">
                        <button
                            type="button"
                            onClick={() => setShowImportConfirm(false)}
                            className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl active:scale-95 transition-transform"
                        >{t('cancel')}</button>
                        <button
                            type="button"
                            onClick={confirmImport}
                            className="flex-1 py-3 bg-primary text-white font-bold rounded-2xl shadow-lg shadow-primary/20 active:scale-95 transition-transform hover:bg-primary/90"
                        >{t('auto_21a6f5a8')}</button>
                    </div>
                }
            >
                <div className="py-3 text-sm text-slate-600 flex flex-col items-center gap-4">
                    <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 ring-8 ring-amber-50/50">
                        <WarningCircle size={28} weight="fill" />
                    </div>
                    <p className="text-center leading-6">{t('auto_2b74a8ac')}</p>
                    <p className="text-xs leading-5">{t('auto_84670d0a')}</p>
                    <p className="text-xs leading-5">{t('auto_ee297fdb')}</p>
                </div>
            </Modal>

            {/* 新建 / 编辑外层分组 Modal */}
            <Modal
                isOpen={!!folderEditor}
                title={folderEditor?.mode === 'edit' ? t('auto_40eb60ac') : t('auto_9c21e4c4')}
                onClose={() => { if (!savingFolder) setFolderEditor(null); }}
                footer={
                    <div className="flex gap-3 w-full">
                        <button
                            type="button"
                            disabled={savingFolder}
                            onClick={() => setFolderEditor(null)}
                            className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl active:scale-95 transition-transform disabled:opacity-50"
                        >{t('cancel')}</button>
                        <button
                            type="button"
                            disabled={savingFolder}
                            onClick={() => void saveFolder()}
                            className="flex-1 py-3 rounded-2xl bg-primary text-white font-bold shadow-lg shadow-primary/20 active:scale-95 transition-transform disabled:opacity-50"
                        >
                            {savingFolder ? t('auto_6644f061') : t('auto_93a23c52')}
                        </button>
                    </div>
                }
            >
                {folderEditor && (
                    <div className="space-y-4 text-sm text-slate-600">
                        <label className="block">
                            <span className="text-xs font-bold text-slate-500">{t('auto_65731c12')}</span>
                            <input
                                aria-label={t('auto_6eb8cb68')}
                                value={folderEditor.name}
                                onChange={event => setFolderEditor({ ...folderEditor, name: event.target.value })}
                                placeholder={t('auto_73b2f7f0')}
                                className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary/60"
                            />
                        </label>
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold text-slate-500">{t('auto_b44526c7')}</span>
                                <span className="text-[11px] text-slate-400">{tx('已选 {size} 本', { size: folderEditor.selectedCategories.size })}</span>
                            </div>
                            <div className="max-h-60 overflow-y-auto rounded-2xl border border-slate-200/80 divide-y divide-slate-100 bg-slate-50/50">
                                {catalog.packages.map(pkg => {
                                    const checked = folderEditor.selectedCategories.has(pkg.category);
                                    const inOtherGroup = pkg.group && pkg.group !== folderEditor.previousName;
                                    return (
                                        <button
                                            key={pkg.category}
                                            type="button"
                                            data-group-pick-book={pkg.category}
                                            onClick={() => toggleFolderCategory(pkg.category)}
                                            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-white transition-colors"
                                        >
                                            <span className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center transition-colors ${checked ? 'bg-primary border-primary text-white' : 'bg-white border-slate-300 text-transparent'}`}>
                                                <Check size={13} weight="bold" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-xs font-bold text-slate-700 truncate">{pkg.category}</span>
                                                <span className="block text-[10px] text-slate-400">{tx('{length} 条词条', { length: pkg.books.length })}{inOtherGroup ? t('auto_3ab761ab').split('{group}').join(String(pkg.group)) : ''}
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-400">{t('auto_8e1d8317')}</p>
                    </div>
                )}
            </Modal>

            {/* 编辑整本世界书 Modal */}
            <Modal
                isOpen={!!groupEditor}
                title={t('auto_0e8e9a65')}
                onClose={() => { if (!savingGroup) setGroupEditor(null); }}
                footer={
                    <button
                        type="button"
                        disabled={savingGroup}
                        onClick={() => void saveGroup()}
                        className="w-full py-3 rounded-2xl bg-primary text-white font-bold disabled:opacity-50"
                    >
                        {savingGroup ? t('auto_6644f061') : t('auto_cbdf3e45')}
                    </button>
                }
            >
                {groupEditor && (
                    <div className="space-y-4 text-sm text-slate-600">
                        <label className="block">{t('auto_37087321')}<input
                                aria-label={t('auto_37087321')}
                                value={groupEditor.name}
                                onChange={event => setGroupEditor({ ...groupEditor, name: event.target.value })}
                                className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                            />
                        </label>
                        <div>
                            <label className="block">{t('auto_c8f8c30c')}<input
                                    aria-label={t('auto_7dbb06c2')}
                                    value={groupEditor.outerGroup}
                                    onChange={event => setGroupEditor({ ...groupEditor, outerGroup: event.target.value })}
                                    placeholder={t('auto_abeb9eae')}
                                    className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                                />
                            </label>
                            {(outerGroupNames.length > 0 || groupEditor.outerGroup.trim()) && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {outerGroupNames.map(gName => (
                                        <button
                                            key={gName}
                                            type="button"
                                            onClick={() => setGroupEditor({ ...groupEditor, outerGroup: gName })}
                                            className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors ${groupEditor.outerGroup.trim() === gName ? 'bg-primary text-white border-primary' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-primary/50'}`}
                                        >
                                            {gName}
                                        </button>
                                    ))}
                                    {groupEditor.outerGroup.trim() && (
                                        <button
                                            type="button"
                                            onClick={() => setGroupEditor({ ...groupEditor, outerGroup: '' })}
                                            className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                                        >{t('auto_b915aa06')}</button>
                                    )}
                                </div>
                            )}
                        </div>
                        <label className="block">{t('auto_2072ff83')}<select
                                aria-label={t('auto_2072ff83')}
                                value={groupEditor.mode}
                                onChange={event => setGroupEditor({ ...groupEditor, mode: event.target.value as 'keep' | 'constant' | 'keyword' })}
                                className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                            >
                                <option value="keep">{t('auto_9ce5bb0c')}</option>
                                <option value="constant">{t('auto_864a8571')}</option>
                                <option value="keyword">{t('auto_6a34883f')}</option>
                            </select>
                        </label>
                        <label className="block">{t('auto_dc5ca86c')}<select
                                aria-label={t('auto_dc5ca86c')}
                                value={groupEditor.scenesMode}
                                onChange={event => setGroupEditor({ ...groupEditor, scenesMode: event.target.value as 'keep' | 'set' })}
                                className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                            >
                                <option value="keep">{t('auto_64c0a2a3')}</option>
                                <option value="set">{t('auto_146a4aab')}</option>
                            </select>
                        </label>
                        {groupEditor.scenesMode === 'set' && (
                            <WorldbookSceneEditor label={t('auto_c09d9c5e')} value={groupEditor.scenes} onChange={scenes => setGroupEditor({ ...groupEditor, scenes })} />
                        )}
                        <p className="text-xs leading-relaxed text-slate-400">{tx('修改本书全部')}{' '}{catalog.packages.find(item => item.category === groupEditor.category)?.books.length || 0}{' '}{tx('条词条，并同步到已经挂载它们的角色。保留原有词条、关键词和挂载关系；不会给其他角色新增挂载。停用的词条仍保持停用。')}</p>
                    </div>
                )}
            </Modal>

        </div>
    );
};

export default WorldbookApp;
