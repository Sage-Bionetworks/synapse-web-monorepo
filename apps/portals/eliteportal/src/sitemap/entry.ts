import * as fs from 'node:fs'
import * as path from 'node:path'

// List all static routes that should appear in the sitemap.
// Dynamic routes (detail pages) are enumerated by the sitemap CLI via sitemapConfig.
const staticRoutes = [
  '/',
  '/Explore/Programs',
  '/Explore/Projects',
  '/Explore/Studies',
  '/Explore/Datasets',
  '/Explore/Models',
  '/Explore/Data',
  '/Explore/Cohort%20Discovery/Individuals',
  '/Explore/Cohort%20Discovery/Data',
  '/Explore/Publications',
  '/Explore/Computational%20Tools',
  '/Explore/People',
  '/Data%20Access/Data%20Acknowledgement',
  '/Data%20Access/Data%20Access%20Overview',
  '/Data%20Access/AI_ML_Acceptable_Use_Policy',
  '/Data%20Access/Approved%20Access%20Requests',
  '/Analysis%20Platforms',
  '/Data%20Contribution',
  '/Data%20Coordinating%20Center',
  '/Overview',
  '/Comparative%20Aging',
  '/Longevity%20Resilience',
  '/Translational%20Science',
  '/Biological%20Aging',
  '/Healthspan',
  '/Cognitive%20Resilience',
  '/Browse%20Tools',
  '/Search',
]

const outputPath = path.join(process.cwd(), 'build', 'sitemap-routes.json')
const dir = path.dirname(outputPath)
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(outputPath, JSON.stringify(staticRoutes, null, 2))
console.log(`Wrote ${staticRoutes.length} routes to ${outputPath}`)
