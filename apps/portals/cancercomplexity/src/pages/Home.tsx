import { ecosystemResourcesSql } from '@/config/resources'
import consortiaHomePageConfig from '@/config/synapseConfigs/consortiaHomePage'
import {
  onIndividualThemeBarPlotPointClick,
  onPointClick,
} from '@/config/synapseConfigs/onPointClick'
import CancerComplexityHeader from '@sage-bionetworks/synapse-portal-framework/components/cancercomplexity/CancerComplexityHeader'
import CancerComplexityIntro from '@sage-bionetworks/synapse-portal-framework/components/cancercomplexity/CancerComplexityIntro'
import CCKPDevelopedBySage from '@sage-bionetworks/synapse-portal-framework/components/csbc-home-page/CCKPDevelopedBySage'
import { SectionLayout } from '@sage-bionetworks/synapse-portal-framework/components/SectionLayout'
import { mergeMeta } from '@sage-bionetworks/synapse-portal-framework/utils/mergeMeta'
import { useLoaderData, type MetaArgs, type MetaDescriptor } from 'react-router'
import {
  Goals,
  prefetchGoals,
} from 'synapse-react-client/components/Goals/Goals'
import { ThemesPlot } from 'synapse-react-client/components/Plot/ThemesPlot'
import {
  Programs,
  prefetchPrograms,
} from 'synapse-react-client/components/Programs/Programs'
import TableQueryEcosystem, {
  prefetchTableQueryEcosystem,
} from 'synapse-react-client/components/Ecosystem/TableQueryEcosystem'
import RssFeedCards from 'synapse-react-client/components/RssFeedCards/index'
import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { Query } from '@sage-bionetworks/synapse-types'
import {
  prefetchRssFeed,
  RssFilter,
} from 'synapse-react-client/components/RssFeedCards/RssFeedCards'
import { createQueryClientForLoader } from '@sage-bionetworks/synapse-portal-framework/utils/createQueryClientForLoader'

export function meta(args: MetaArgs): MetaDescriptor[] {
  const portalDescription = import.meta.env.VITE_PORTAL_DESCRIPTION
  const portalUrl = `https://${import.meta.env.VITE_PORTAL_KEY}.synapse.org`
  return mergeMeta(args, [
    { title: import.meta.env.VITE_PORTAL_NAME },
    { name: 'description', content: portalDescription },
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@type': 'DataCatalog',
        '@id': portalUrl,
        name: import.meta.env.VITE_PORTAL_NAME,
        description: portalDescription,
        provider: [
          {
            '@type': 'Organization',
            '@id': 'Sage Bionetworks',
            name: 'Sage Bionetworks',
            url: 'https://www.synapse.org/',
          },
        ],
      },
    },
  ])
}

const GOALS_ENTITY_ID = 'syn66276142'

const RSS_URL = 'https://news.cancercomplexity.synapse.org'
const RSS_FILTER: RssFilter = {
  type: 'category',
  value: 'CCKP',
}
const ECOSYSTEM_QUERY: Query = { sql: ecosystemResourcesSql }

export async function loader() {
  const queryClient = createQueryClientForLoader()
  await Promise.all([
    prefetchGoals(queryClient, GOALS_ENTITY_ID),
    prefetchRssFeed(queryClient, RSS_URL, RSS_FILTER),
    prefetchPrograms(queryClient, consortiaHomePageConfig.entityId),
    prefetchTableQueryEcosystem(queryClient, ECOSYSTEM_QUERY),
  ])
  return { dehydratedState: dehydrate(queryClient) }
}

function Home() {
  const { dehydratedState } = useLoaderData<typeof loader>()

  return (
    <HydrationBoundary state={dehydratedState}>
      <CancerComplexityHeader />
      <SectionLayout>
        <CancerComplexityIntro />
      </SectionLayout>
      <div className={'home-bg-dark'}>
        <SectionLayout
          title={'What Resources are Available?'}
          centerTitle
          ContainerProps={{
            className: 'home-spacer',
          }}
        >
          <Goals entityId={GOALS_ENTITY_ID} isAssetIcon={true} />
        </SectionLayout>
      </div>

      <SectionLayout
        title={'What Research Themes are Scientists Currently Focusing On?'}
        centerTitle
        ContainerProps={{
          className: 'home-spacer',
        }}
      >
        <ThemesPlot
          onPointClick={params => {
            void onPointClick(params)
          }}
          onIndividualThemeBarPlotPointClick={params => {
            void onIndividualThemeBarPlotPointClick(params)
          }}
          topBarPlot={{
            entityId: 'syn21641485',
            xField: 'totalCount',
            yField: 'groupBy',
            groupField: 'consortium',
            colors: {
              CCBIR: 'rgba(24, 115, 107, 1)',
              CSBC: 'rgba(156, 196, 233, 1)',
              ICBP: 'rgba(226, 149, 12, 1)',
              MetNet: 'rgba(30, 44, 72, 1)',
              NCI: 'rgba(249, 204, 125, 1)',
              PDMC: 'rgba(32, 171, 159, 1)',
              'PS-ON': 'rgba(197, 191, 223, 1)',
              TEC: 'rgba(59, 88, 143, 1)',
              'Sage Bionetworks': 'rgba(127, 127, 127, 1)',
            },
            whereClause: 'totalCount is not NULL',
          }}
          sideBarPlot={{
            entityId: 'syn21649281',
            xField: 'totalCount',
            yField: 'theme',
            groupField: 'consortium',
            countLabel: 'grants',
            plotStyle: {
              backgroundColor: '#f5f9fa',
            },
            colors: {
              CSBC: '#1c76af',
              'PS-ON': '#5bb0b5',
              ICBP: '#9cc4e9',
              TEC: '#c5bfdf',
            },
          }}
          dotPlot={{
            entityId: 'syn21639584',
            xField: 'totalCount',
            yField: 'theme',
            groupField: 'groupBy',
            infoField: 'themeDescription',
            whereClause: "groupBy IN ('publications', 'tools', 'datasets')",
            markerSymbols: {
              tools: 'y-down',
              datasets: 'diamond-x',
              publications: 'circle',
            },
            plotStyle: {
              markerLine: 'rgba(0, 0, 0,1)',
              markerFill: 'rgba(255, 255, 255,1)',
              markerSize: 11,
              backgroundColor: '#f5f9fa',
            },
          }}
        />
      </SectionLayout>
      <div className={'home-bg-dark'}>
        <SectionLayout
          title={"What's New"}
          centerTitle
          ContainerProps={{ className: 'home-spacer' }}
        >
          <RssFeedCards
            url={RSS_URL}
            filter={RSS_FILTER}
            itemsToShow={3}
            allowCategories={[]}
          />
        </SectionLayout>
      </div>
      <SectionLayout
        title={'Consortia'}
        centerTitle
        ContainerProps={{
          className: 'home-spacer cancercomplexity-consortia',
        }}
      >
        <Programs {...consortiaHomePageConfig} />
      </SectionLayout>
      <div className={'home-bg-dark'}>
        <SectionLayout
          title="The Cancer Resource Information Ecosystem"
          centerTitle
          ContainerProps={{
            className: 'home-spacer',
          }}
        >
          <TableQueryEcosystem query={ECOSYSTEM_QUERY} />
        </SectionLayout>
      </div>
      <SectionLayout>
        <CCKPDevelopedBySage />
      </SectionLayout>
    </HydrationBoundary>
  )
}

export default Home
