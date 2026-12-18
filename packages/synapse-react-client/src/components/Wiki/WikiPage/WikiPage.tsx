import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import MarkdownSynapse, {
  NO_WIKI_CONTENT,
} from '@/components/Markdown/MarkdownSynapse'
import OldWikiVersionAlert from '@/components/Wiki/WikiHistory/OldWikiVersionAlert'
import WikiModifiedFooter from '@/components/Wiki/WikiHistory/WikiModifiedFooter'
import { useWikiPageTree } from '@/components/Wiki/WikiPageTree/useWikiPageTree'
import WikiPageOrderEditor from '@/components/Wiki/WikiPageTree/WikiPageOrderEditor'
import WikiPageTree from '@/components/Wiki/WikiPageTree/WikiPageTree'
import { useGetEntityHeader } from '@/synapse-queries/entity/useGetEntityHeaders'
import {
  useGetRootWikiPageKey,
  useGetWikiAttachments,
  useGetWikiPage,
} from '@/synapse-queries/wiki/useWiki'
import { useGetWikiPageVersion } from '@/synapse-queries/wiki/useWikiNavigation'
import type {
  WikiPageOrRootReference,
  WikiPageReference,
} from '@/synapse-queries/wiki/WikiPageReference'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { Alert, Box, Button, Typography } from '@mui/material'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { useMemo, useState } from 'react'
import styles from './WikiPage.module.scss'

const NOT_FOUND_STATUS = 404

export type WikiPageProps = {
  /** The page to show; the owner's root page when it names none */
  wikiPage: WikiPageOrRootReference
  /** The path of another page of the same wiki, for the page tree's links */
  getWikiPagePath: (wikiPageId: string) => string
  /** When the page doesn't exist, say so and show the owner's root page instead, as an entity's Wiki tab does */
  fallsBackToRootPage?: boolean
  /** Whether the reader may edit the wiki, which lets them restore an old version of a page */
  canEdit?: boolean
  /** Shows the page order editor in place of an entity wiki's page tree */
  isReorderingPages?: boolean
  /** Called when the user finishes reordering the pages */
  onReorderDone?: () => void
}

/**
 * A page of a Synapse wiki as SynapseWebClient showed it: an entity wiki's page tree beside the page, the page's
 * title (subpages only), its content, and when it was created and last modified, with its revision history.
 */
export default function WikiPage(props: WikiPageProps) {
  const {
    wikiPage,
    getWikiPagePath,
    fallsBackToRootPage = false,
    canEdit = false,
    isReorderingPages = false,
    onReorderDone,
  } = props
  const { ownerObjectType, ownerObjectId } = wikiPage
  const isEntityWiki = ownerObjectType === ObjectType.ENTITY
  // The tree loads alongside the page, and stays mounted while the reader moves between pages
  const tree = useWikiPageTree(ownerObjectId, { enabled: isEntityWiki })
  const requestedPageReference = useMemo(
    () => ({
      ownerObjectType,
      ownerObjectId,
      wikiPageId: wikiPage.wikiPageId ?? '',
    }),
    [ownerObjectType, ownerObjectId, wikiPage.wikiPageId],
  )
  // Shares its request with the page's body, which shows the same page
  const requestedPage = useGetWikiPage(requestedPageReference, {
    enabled: fallsBackToRootPage && Boolean(wikiPage.wikiPageId),
  })
  const fallsBack =
    fallsBackToRootPage && requestedPage.error?.status === NOT_FOUND_STATUS
  const rootWikiPageKey = useGetRootWikiPageKey(
    ownerObjectType,
    ownerObjectId,
    { enabled: !wikiPage.wikiPageId || fallsBack },
  )
  // The page on screen: the requested one, or the root page when there is none or it falls back
  const currentWikiPageId =
    (fallsBack ? undefined : wikiPage.wikiPageId) ??
    rootWikiPageKey.data?.wikiPageId
  // SynapseWebClient showed the page tree only for an entity wiki with subpages
  const hasPageTree = isEntityWiki && (tree.root?.children.length ?? 0) > 0
  const isShowingOrderEditor = isEntityWiki && isReorderingPages
  const hasSidePanel = hasPageTree || isShowingOrderEditor
  // The tree's root is labelled with the entity's name
  const { data: entityHeader } = useGetEntityHeader(
    hasSidePanel ? ownerObjectId : undefined,
  )
  const rootTitle = entityHeader?.name ?? ownerObjectId
  const [isTreeShowing, setIsTreeShowing] = useState(true)

  let body = <SynapseSpinner />
  if (rootWikiPageKey.error) {
    body = <ErrorBanner error={rootWikiPageKey.error} />
  } else if (
    rootWikiPageKey.data === null ||
    (fallsBack && currentWikiPageId === wikiPage.wikiPageId)
  ) {
    body = <Typography variant="body1">{NO_WIKI_CONTENT}</Typography>
  } else if (currentWikiPageId) {
    body = (
      <>
        {fallsBack && (
          <Alert severity="info" className={styles.notice}>
            Wiki not found (id={wikiPage.wikiPageId}), loading root wiki page
            instead.
          </Alert>
        )}
        <WikiPageBody
          wikiPage={{
            ownerObjectType,
            ownerObjectId,
            wikiPageId: currentWikiPageId,
          }}
          canEdit={canEdit}
        />
      </>
    )
  }

  return (
    <Box className={hasSidePanel ? styles.layout : undefined}>
      {isShowingOrderEditor && (
        <Box className={styles.tree}>
          <WikiPageOrderEditor
            entityId={ownerObjectId}
            rootTitle={rootTitle}
            onDone={() => onReorderDone?.()}
          />
        </Box>
      )}
      {hasPageTree && (
        // Hidden rather than removed, so the pages the reader expanded stay expanded
        <Box
          className={styles.tree}
          hidden={!isTreeShowing || isShowingOrderEditor}
        >
          <WikiPageTree
            root={tree.root!}
            currentWikiPageId={currentWikiPageId}
            rootTitle={rootTitle}
            getWikiPagePath={getWikiPagePath}
          />
        </Box>
      )}
      <Box className={styles.content}>
        {hasPageTree && !isShowingOrderEditor && (
          <Button
            size="small"
            variant="text"
            className={styles.treeToggle}
            aria-expanded={isTreeShowing}
            onClick={() => setIsTreeShowing(!isTreeShowing)}
          >
            {isTreeShowing ? '« Hide Pages' : 'Show Pages »'}
          </Button>
        )}
        {body}
      </Box>
    </Box>
  )
}

function WikiPageBody({
  wikiPage,
  canEdit,
}: {
  wikiPage: WikiPageReference
  canEdit: boolean
}) {
  const { ownerObjectType, ownerObjectId, wikiPageId } = wikiPage
  const reference = useMemo(
    () => ({ ownerObjectType, ownerObjectId, wikiPageId }),
    [ownerObjectType, ownerObjectId, wikiPageId],
  )
  const { data: page, error } = useGetWikiPage(reference)
  // Requested with the page rather than after it, for the attachment widgets the page's content renders
  useGetWikiAttachments(reference)

  if (error?.status === NOT_FOUND_STATUS) {
    return <Typography variant="body1">{NO_WIKI_CONTENT}</Typography>
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!page) {
    return <SynapseSpinner />
  }
  return (
    <WikiPageContent
      // A version picked from one page's history doesn't apply to another page
      key={wikiPageId}
      reference={reference}
      title={page.parentWikiId ? page.title : undefined}
      createdOn={page.createdOn}
      modifiedOn={page.modifiedOn}
      canEdit={canEdit}
    />
  )
}

type WikiPageContentProps = {
  reference: WikiPageReference
  /** A subpage's title; the root page has none */
  title?: string
  createdOn: string
  modifiedOn: string
  canEdit: boolean
}

function WikiPageContent(props: WikiPageContentProps) {
  const { reference, title, createdOn, modifiedOn, canEdit } = props
  const [selectedVersion, setSelectedVersion] = useState<string>()
  const isShowingOlderVersion = selectedVersion !== undefined
  const { data: olderPage, error: olderPageError } = useGetWikiPageVersion(
    reference,
    Number(selectedVersion),
    { enabled: isShowingOlderVersion },
  )

  return (
    <Box className={styles.page}>
      {title && (
        <Typography variant="headline1" component="h2" className={styles.title}>
          {title}
        </Typography>
      )}
      {isShowingOlderVersion && (
        <OldWikiVersionAlert
          wikiPage={reference}
          version={selectedVersion}
          canEdit={canEdit}
          onViewCurrent={() => setSelectedVersion(undefined)}
        />
      )}
      {isShowingOlderVersion ? (
        <OlderVersionContent
          reference={reference}
          markdown={olderPage?.markdown}
          isLoaded={olderPage !== undefined}
          error={olderPageError}
        />
      ) : (
        <MarkdownSynapse
          ownerId={reference.ownerObjectId}
          wikiId={reference.wikiPageId}
          objectType={reference.ownerObjectType}
          showPlaceholderIfNoWikiContent
          loadingSkeletonRowCount={10}
        />
      )}
      <WikiModifiedFooter
        createdOn={createdOn}
        modifiedOn={modifiedOn}
        wikiPage={reference}
        selectedVersion={selectedVersion}
        onSelectVersion={setSelectedVersion}
        canEdit={canEdit}
        onRestored={() => setSelectedVersion(undefined)}
      />
    </Box>
  )
}

function OlderVersionContent(props: {
  reference: WikiPageReference
  markdown?: string
  isLoaded: boolean
  error: SynapseClientError | null
}) {
  const { reference, markdown, isLoaded, error } = props
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!isLoaded) {
    return <SynapseSpinner />
  }
  if (!markdown) {
    return <Typography variant="body1">{NO_WIKI_CONTENT}</Typography>
  }
  return (
    <MarkdownSynapse
      ownerId={reference.ownerObjectId}
      wikiId={reference.wikiPageId}
      objectType={reference.ownerObjectType}
      markdown={markdown}
    />
  )
}
