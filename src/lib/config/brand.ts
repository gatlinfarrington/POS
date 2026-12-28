/** Single source of truth for the product name and commercial details. Rename the app here. */
export const brand = {
	name: 'PassPOS',
	tagline: 'The training point of sale for culinary classrooms',
	description:
		'A point-of-sale simulator for high school culinary programs. Practice service, cash handling and kitchen ticket flow with no real payments and no student personal information.',
	contactEmail: 'hello@passpos.example',
	priceCents: 49_500,
	pricePeriod: 'year',
	/** Dates on receipts, reports and exports use this zone. */
	timeZone: 'America/Phoenix',
	/** Prefix for cookie names. Changing it signs everyone out. */
	cookiePrefix: 'passpos'
} as const;
