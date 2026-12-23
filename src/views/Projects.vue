<template>
  <AppLayout>
    <div class="projects">
      <header class="projects__header">
        <div>
          <p class="projects__eyebrow">AKAI / PROJECTS</p>
          <h1 class="projects__title">项目</h1>
          <p class="projects__intro">开源项目、应用与工具的作品集。</p>
        </div>
        <div v-if="!loading && !error" class="projects__stats" role="group" aria-label="作品集统计">
          <div class="projects__stat">
            <strong>{{ projects.length }}</strong>
            <span>个项目</span>
          </div>
          <div class="projects__stat-divider" aria-hidden="true" />
          <div class="projects__stat">
            <strong>{{ onlineProjectsCount }}</strong>
            <span>个在线入口</span>
          </div>
        </div>
      </header>

      <div v-if="loading" class="projects__state" role="status">
        <p>正在加载项目...</p>
      </div>

      <div v-else-if="error" class="projects__state" role="alert">
        <p>{{ error }}</p>
        <button type="button" class="projects__reset" @click="loadProjects">重新加载</button>
      </div>

      <template v-else>
        <section class="projects__filters" aria-label="项目筛选">
          <div class="projects__search-row">
            <div class="projects__search">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg>
              <input
                id="projects-search"
                ref="searchInput"
                v-model="searchQuery"
                type="search"
                aria-label="搜索项目"
                placeholder="搜索项目、简介或技术..."
                autocomplete="off"
              />
              <button v-if="searchQuery" type="button" class="projects__search-clear" aria-label="清除搜索" @click="clearSearch">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
              </button>
            </div>
            <div class="projects__results">
              <p role="status">显示 <strong>{{ filteredProjects.length }}</strong> / {{ projects.length }} 个项目</p>
              <button v-if="hasFilters" type="button" class="projects__reset" @click="resetFilters">清除筛选</button>
            </div>
          </div>

          <div v-if="allTags.length" class="projects__tags" role="group" aria-label="按技术标签筛选">
            <button
              type="button"
              class="projects__tag"
              :class="{ 'projects__tag--active': selectedTag === null }"
              :aria-pressed="selectedTag === null"
              @click="selectedTag = null"
            >全部</button>
            <button
              v-for="tag in visibleTags"
              :key="tag.name"
              type="button"
              class="projects__tag"
              :class="{ 'projects__tag--active': selectedTag === tag.name }"
              :aria-pressed="selectedTag === tag.name"
              @click="selectedTag = tag.name"
            >
              {{ tag.name }} <span class="projects__tag-count">{{ tag.count }}</span>
            </button>
            <button
              v-if="hiddenTagCount > 0"
              type="button"
              class="projects__tag projects__tag--more"
              :aria-expanded="showAllTags"
              @click="showAllTags = !showAllTags"
            >
              {{ showAllTags ? '收起标签' : `更多标签（${hiddenTagCount}）` }}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" :class="{ 'projects__chevron--up': showAllTags }"><path d="m6 9 6 6 6-6"/></svg>
            </button>
          </div>
        </section>

        <div v-if="filteredProjects.length === 0" class="projects__state">
          <p v-if="projects.length === 0">暂无项目。</p>
          <template v-else>
            <p>没有匹配的项目，试试其他关键词或技术标签。</p>
            <button type="button" class="projects__reset" @click="resetFilters">查看全部项目</button>
          </template>
        </div>

        <div v-else class="projects__grid">
          <article
            v-for="project in filteredProjects"
            :key="project.id"
            class="projects__card glass-card"
          >
            <router-link :to="`/projects/${project.id}`" class="projects__card-title-link">
              <h2 class="projects__card-name">{{ project.name }}</h2>
            </router-link>
            <p class="projects__card-description" :title="project.description || undefined">{{ project.description || '暂无简介，查看项目详情了解更多。' }}</p>
            <div v-if="project.tech?.length" class="projects__card-techs" aria-label="技术标签">
              <span v-for="tech in project.tech.slice(0, CARD_TAG_LIMIT)" :key="tech" class="projects__card-tech">
                {{ tech }}
              </span>
              <span v-if="project.tech.length > CARD_TAG_LIMIT" class="projects__card-tech projects__card-tech--more" :title="project.tech.slice(CARD_TAG_LIMIT).join('、')" :aria-label="`更多技术：${project.tech.slice(CARD_TAG_LIMIT).join('、')}`">
                +{{ project.tech.length - CARD_TAG_LIMIT }}
              </span>
            </div>
            <div class="projects__card-actions">
              <a
                :href="project.url"
                target="_blank"
                rel="noopener noreferrer"
                class="projects__card-link"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
                GitHub
              </a>
              <a
                v-if="project.website"
                :href="project.website"
                target="_blank"
                rel="noopener noreferrer"
                class="projects__card-link projects__card-link--website"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>
                {{ project.websiteLabel || '在线体验' }}
              </a>
              <a
                v-if="project.videoUrl"
                :href="project.videoUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="projects__card-link projects__card-link--video"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                视频案例
              </a>
            </div>
          </article>
        </div>
      </template>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'

interface ProjectData {
  id: string
  name: string
  description: string
  tech: string[]
  url: string
  website?: string | null
  websiteLabel?: string | null
  videoUrl?: string | null
  readme: string
}

const projects = ref<ProjectData[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const selectedTag = ref<string | null>(null)
const searchQuery = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const showAllTags = ref(false)

const TAG_LIMIT = 6
const CARD_TAG_LIMIT = 6

const allTags = computed(() => {
  const counts = new Map<string, number>()
  for (const project of projects.value) {
    for (const tag of new Set(project.tech ?? [])) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
})

// Keep the active tag visible when collapsing the less frequent labels.
const collapsedTags = computed(() => {
  const tags = allTags.value.slice(0, TAG_LIMIT)
  const active = allTags.value.find(tag => tag.name === selectedTag.value)
  if (active && !tags.includes(active)) {
    tags.splice(TAG_LIMIT - 1, 1, active)
  }
  return tags
})
const visibleTags = computed(() => showAllTags.value ? allTags.value : collapsedTags.value)
const hiddenTagCount = computed(() => allTags.value.length - collapsedTags.value.length)
const onlineProjectsCount = computed(() => projects.value.filter(project => project.website).length)

function normaliseSearch(value: string): string {
  return value.normalize('NFKC').toLowerCase().trim()
}

const filteredProjects = computed(() => {
  const terms = normaliseSearch(searchQuery.value).split(/\s+/).filter(Boolean)
  return projects.value.filter(project => {
    if (selectedTag.value !== null && !(project.tech ?? []).includes(selectedTag.value)) return false
    const haystack = normaliseSearch([
      project.name, project.description, project.id, ...(project.tech ?? []),
    ].join(' '))
    return terms.every(term => haystack.includes(term))
  })
})

const hasFilters = computed(() => selectedTag.value !== null || searchQuery.value.trim().length > 0)

function clearSearch(): void {
  searchQuery.value = ''
  searchInput.value?.focus()
}

function resetFilters(): void {
  selectedTag.value = null
  showAllTags.value = false
  clearSearch()
}

const baseUrl = import.meta.env.BASE_URL || '/'

async function loadProjects(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const res = await fetch(`${baseUrl}projects-data/projects.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error('Unexpected project data')
    projects.value = data
  } catch {
    error.value = '无法加载项目数据'
  } finally {
    loading.value = false
  }
}

onMounted(loadProjects)
</script>

<style lang="scss" scoped>
.projects {
  min-width: 0;

  &__header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: $spacing-lg;
    margin-bottom: $spacing-lg;
  }

  &__eyebrow {
    color: #4a7080;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.13em;
    margin-bottom: 3px;
  }

  &__title {
    font-size: clamp(30px, 3vw, 42px);
    font-weight: 700;
    line-height: 1.2;
  }

  &__intro {
    color: $text-secondary;
    font-size: $font-size-sm;
    margin-top: 8px;
  }

  &__stats {
    display: flex;
    align-items: center;
    flex: 0 0 auto;
    gap: $spacing-lg;
    padding: 12px 20px;
    border: 1px solid rgba(255, 255, 255, 0.55);
    border-radius: $radius-lg;
    background: rgba(255, 255, 255, 0.25);
  }

  &__stat {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    color: $text-secondary;
    font-size: $font-size-xs;
    white-space: nowrap;

    strong {
      color: $text-primary;
      font-size: $font-size-xl;
      font-weight: 700;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
  }

  &__stat-divider {
    align-self: stretch;
    width: 1px;
    background: rgba(106, 106, 138, 0.2);
  }

  &__filters {
    @include glass;
    padding: $spacing-md;
    border-radius: $radius-lg;
    margin-bottom: $spacing-lg;
  }

  &__search-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: $spacing-sm $spacing-md;
  }

  &__search {
    display: flex;
    align-items: center;
    flex: 1 1 260px;
    min-width: 0;
    max-width: 570px;
    min-height: 44px;
    gap: 10px;
    padding: 0 10px 0 14px;
    border-radius: $radius-md;
    border: 1px solid rgba(106, 106, 138, 0.16);
    background: rgba(255, 255, 255, 0.48);
    color: $text-secondary;

    &:focus-within {
      border-color: #167d9c;
      box-shadow: 0 0 0 2px rgba(#167d9c, 0.16);
    }

    > svg { flex: none; }

    input {
      min-width: 0;
      width: 100%;
      border: 0;
      background: transparent;
      color: $text-primary;
      font: inherit;
      outline: none;
      padding: 10px 0;

      &::placeholder { color: $text-secondary; }
      &::-webkit-search-cancel-button { display: none; }
    }
  }

  &__search-clear {
    display: grid;
    place-items: center;
    flex: none;
    width: 30px;
    height: 30px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: $text-secondary;
    cursor: pointer;

    &:hover { background: rgba(106, 106, 138, 0.12); }
  }

  &__results {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: $spacing-sm;
    color: $text-secondary;
    font-size: $font-size-sm;
    font-variant-numeric: tabular-nums;

    strong { color: $text-primary; }
  }

  &__reset {
    flex: none;
    padding: 7px 10px;
    border: 0;
    border-radius: $radius-sm;
    color: #28647c;
    background: rgba(255, 255, 255, 0.32);
    font: inherit;
    font-weight: 600;
    cursor: pointer;

    &:hover { background: rgba(255, 255, 255, 0.65); }
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid rgba(106, 106, 138, 0.12);
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    max-width: 100%;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.62);
    background: rgba(255, 255, 255, 0.25);
    color: $text-primary;
    font-size: $font-size-xs;
    font-weight: 600;
    cursor: pointer;
    overflow-wrap: anywhere;
    transition: background $transition-fast, color $transition-fast, border-color $transition-fast;

    &:hover { background: rgba(255, 255, 255, 0.6); }

    &--active {
      color: #fff;
      background: #28647c;
      border-color: #28647c;

      &:hover { background: #21556a; }
    }

    &--more { color: #28647c; border-color: rgba(#28647c, 0.25); }
  }

  &__tag-count {
    font-weight: 500;
    opacity: 0.8;
    font-variant-numeric: tabular-nums;
  }

  &__chevron--up { transform: rotate(180deg); }

  &__state {
    @include glass;
    border-radius: $radius-lg;
    display: flex;
    min-height: 160px;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    text-align: center;
    gap: $spacing-sm;
    color: $text-secondary;
    padding: $spacing-xl $spacing-md;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    gap: $spacing-md;
  }

  &__card {
    @include glass-card($radius-lg);
    min-width: 0;
    position: relative;
    isolation: isolate;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
    background: rgba(255, 255, 255, 0.22);
    transition: background $transition-fast, box-shadow $transition-fast;

    &:focus-within {
      background: rgba(255, 255, 255, 0.42);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.8), 0 12px 32px rgba(0, 0, 0, 0.1);
    }
  }

  &__card-title-link {
    color: $text-primary;
    text-decoration: none;

    // Stretch the native detail link over the card. Independent action links
    // stack above this hit area, so they retain their own destinations and
    // keyboard interaction without any nested or synthetic links.
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
      border-radius: $radius-lg;
    }

    &:hover, &:focus-visible { color: #28647c; }

    &:focus-visible {
      outline: none;
      &::after {
        outline: 2px solid #167d9c;
        outline-offset: 3px;
      }
    }
  }

  &__card-name {
    min-width: 0;
    font-size: clamp(18px, 1.8vw, 22px);
    font-weight: 700;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  &__card-description {
    color: #505168;
    font-size: $font-size-sm;
    line-height: 1.6;
    overflow-wrap: anywhere;
    // Limit long GitHub blurbs without forcing short cards to leave a large gap.
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }

  &__card-techs {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  &__card-tech {
    padding: 2px 8px;
    max-width: 100%;
    border-radius: $radius-sm;
    background: rgba($accent-primary, 0.25);
    color: #345f70;
    font-weight: 500;
    font-size: $font-size-xs;
    overflow-wrap: anywhere;

    &--more { background: rgba(106, 106, 138, 0.1); color: $text-secondary; }
  }

  &__card-link {
    position: relative;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    padding: 6px 10px;
    max-width: 100%;
    border-radius: $radius-sm;
    border: 1px solid transparent;
    background: #24292e;
    color: #fff;
    font-size: $font-size-xs;
    font-weight: 600;
    line-height: 1.4;
    text-decoration: none;
    overflow-wrap: anywhere;
    transition: background $transition-fast, opacity $transition-fast;

    > svg { flex: none; }
    &:hover { color: #fff; opacity: 0.85; }

    &--website {
      background: rgba($accent-primary, 0.24);
      color: #28647c;
      border-color: rgba(#28647c, 0.2);
      &:hover { color: #21556a; background: rgba($accent-primary, 0.36); opacity: 1; }
    }

    &--video {
      background: rgba($bilibili-pink, 0.14);
      color: #a23e66;
      border-color: rgba($bilibili-pink, 0.36);
      &:hover { color: #873254; background: rgba($bilibili-pink, 0.22); opacity: 1; }
    }
  }

  &__card-actions {
    margin-top: auto;
    padding-top: 12px;
    border-top: 1px solid rgba(106, 106, 138, 0.12);
    display: flex;
    flex-wrap: wrap;
    gap: $spacing-sm;
  }

  @media (max-width: 767px) {
    &__header { align-items: flex-start; flex-direction: column; gap: $spacing-sm; margin-bottom: $spacing-md; }
    &__stats { padding: 8px 12px; gap: $spacing-md; }
    &__stat strong { font-size: $font-size-lg; }
    &__filters { padding: 12px; margin-bottom: $spacing-md; }
    &__search { flex-basis: 100%; max-width: none; }
    &__tag { min-height: 36px; }
    &__card-link { min-height: 38px; }
    &__card { padding: $spacing-md; }
  }

  @media (prefers-reduced-motion: reduce) {
    &__card, &__tag, &__card-link { transition: none; }
  }
}
</style>
