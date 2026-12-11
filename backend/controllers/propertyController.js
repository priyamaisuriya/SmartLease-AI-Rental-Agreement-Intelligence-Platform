const mongoose = require('mongoose');
const Property = require('../models/Property');
const Agreement = require('../models/Agreement');
const User = require('../models/User');
const Rental = require('../models/Rental');
const { notifyAdmins } = require('../services/notificationService');

const {
    parseDateOnly,
    todayUtc,
    overlapFilter,
    escapeRegex
} = require('../utils/dates');

const {
    createActivityLog
} = require('../services/activityLogService');


// ============================================================
// CREATE PROPERTY
// POST /api/properties
// LANDLORD ONLY
// ============================================================

const createProperty = async (req, res) => {
    try {

        const user = await User.findById(req.user.id)
            .select('role isActive');

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                message: 'Your account is inactive'
            });
        }

        if (user.role !== 'landlord') {
            return res.status(403).json({
                message: 'Only landlords can create properties'
            });
        }

        const {
            title,
            description,
            propertyType,
            address,
            city,
            state,
            pincode,
            bedrooms,
            bathrooms,
            area,
            furnishing,
            monthlyRent,
            securityDeposit,
            amenities,
            availableFrom,
            landmark,
            customPropertyType,
            conditions,
            minDuration,
            maxDuration
        } = req.body;


        // --------------------------------------------------------
        // REQUIRED FIELD VALIDATION
        // --------------------------------------------------------

        if (
            !title ||
            !propertyType ||
            !address ||
            !city ||
            !state ||
            monthlyRent === undefined
        ) {
            return res.status(400).json({
                message:
                    'Title, property type, address, city, state and monthly rent are required'
            });
        }


        // --------------------------------------------------------
        // DRAFT AGREEMENT VALIDATION
        // --------------------------------------------------------

        // Draft agreement is optional, can rely on text conditions
        let hasDraftAgreement = false;
        if (
            req.files &&
            req.files.draftAgreement &&
            req.files.draftAgreement.length > 0
        ) {
            hasDraftAgreement = true;
        }


        // --------------------------------------------------------
        // PROPERTY DATA
        // --------------------------------------------------------

        const propertyData = {
            landlord: req.user.id,
            title,
            description,
            propertyType,
            address,
            city,
            state,
            pincode,
            bedrooms,
            bathrooms,
            area,
            furnishing,
            monthlyRent,
            securityDeposit,

            amenities: Array.isArray(amenities)
                ? amenities
                : (amenities ? [amenities] : []),

            availableFrom: availableFrom || null,
            landmark,
            customPropertyType,
            conditions: conditions || '',
            minDuration: minDuration || 1,
            maxDuration: maxDuration || 120,

            status: 'available'
        };


        // --------------------------------------------------------
        // PROPERTY IMAGES
        // --------------------------------------------------------

        if (req.files && req.files.images) {

            propertyData.images = req.files.images.map(
                file => `/uploads/properties/${file.filename}`
            );

        } else {

            propertyData.images = [];

        }


        // --------------------------------------------------------
        // CREATE PROPERTY
        // --------------------------------------------------------

        const property = await Property.create(propertyData);


        // --------------------------------------------------------
        // CREATE DRAFT AGREEMENT
        // --------------------------------------------------------

        if (hasDraftAgreement) {
            const draftFile = req.files.draftAgreement[0];

            let fileType = 'pdf';

            const originalName =
                draftFile.originalname.toLowerCase();

            if (originalName.endsWith('.doc')) {
                fileType = 'doc';
            }

            if (originalName.endsWith('.docx')) {
                fileType = 'docx';
            }


            const draftAgreement = await Agreement.create({

                property: property._id,

                landlord: req.user.id,

                title: `Draft Agreement - ${property.title}`,

                originalFileName:
                    draftFile.originalname,

                fileUrl:
                    `/uploads/properties/${draftFile.filename}`,

                fileType,

                status: 'draft'

            });


            // --------------------------------------------------------
            // LINK AGREEMENT TO PROPERTY
            // --------------------------------------------------------

            property.draftAgreement =
                draftAgreement._id;

            await property.save();
        }


        await notifyAdmins({
            title: `New property listed: ${property.title}`,
            message: `A landlord listed "${property.title}" in ${property.city}.`,
            type: 'system',
            link: `/admin/properties/${property._id}`,
            relatedEntityModel: 'Property',
            relatedEntityId: property._id
        });

        // --------------------------------------------------------
        // ACTIVITY LOG
        // --------------------------------------------------------

        await createActivityLog({

            userId: req.user.id,

            action: 'PROPERTY_CREATED',

            module: 'PROPERTY',

            description:
                `Property "${property.title}" was created`,

            targetType: 'Property',

            targetId: property._id,

            metadata: {

                propertyType:
                    property.propertyType,

                city:
                    property.city,

                state:
                    property.state,

                monthlyRent:
                    property.monthlyRent

            },

            req,

            status: 'success'

        });


        // --------------------------------------------------------
        // RESPONSE
        // --------------------------------------------------------

        return res.status(201).json({

            message:
                'Property created successfully',

            property

        });


    } catch (err) {

        console.error(
            'Create property error:',
            err
        );

        return res.status(500).json({
            message: 'Server error'
        });
    }
};


// ============================================================
// GET MY PROPERTIES
// GET /api/properties/my-properties
// ============================================================

const getMyProperties = async (req, res) => {

    try {

        const properties =
            await Property.find({
                landlord: req.user.id
            })
                .sort({
                    createdAt: -1
                })
                .populate(
                    'landlord',
                    'name email phone'
                )
                .populate(
                    'draftAgreement'
                );


        return res.json({

            count:
                properties.length,

            properties

        });


    } catch (err) {

        console.error(
            'Get my properties error:',
            err
        );

        return res.status(500).json({
            message: 'Server error'
        });
    }
};


// ============================================================
// GET AVAILABLE PROPERTIES
// GET /api/properties/available
// ============================================================

const getAvailableProperties = async (req, res) => {

    try {

        const {
            city,
            state,
            propertyType,
            furnishing,
            minRent,
            maxRent
        } = req.query;


        const filter = {
            status: { $in: ['available', 'rented'] }
        };


        // --------------------------------------------------------
        // CITY
        // --------------------------------------------------------

        // Query values must be plain strings (blocks operator objects such as
        // ?city[$ne]=x) and are escaped before being used in a regex.
        const asText = (v) =>
            (typeof v === 'string' ? v.trim().slice(0, 100) : '');

        if (asText(city)) {

            filter.city =
                new RegExp(escapeRegex(asText(city)), 'i');

        }


        // --------------------------------------------------------
        // STATE
        // --------------------------------------------------------

        if (asText(state)) {

            filter.state =
                new RegExp(escapeRegex(asText(state)), 'i');

        }


        // --------------------------------------------------------
        // PROPERTY TYPE
        // --------------------------------------------------------

        if (asText(propertyType)) {

            filter.propertyType =
                asText(propertyType);

        }


        // --------------------------------------------------------
        // FURNISHING
        // --------------------------------------------------------

        if (asText(furnishing)) {

            filter.furnishing =
                asText(furnishing);

        }


        // --------------------------------------------------------
        // RENT RANGE
        // --------------------------------------------------------

        const minRentNum = typeof minRent === 'string' && minRent !== '' ? Number(minRent) : NaN;
        const maxRentNum = typeof maxRent === 'string' && maxRent !== '' ? Number(maxRent) : NaN;

        if (!Number.isNaN(minRentNum) || !Number.isNaN(maxRentNum)) {

            filter.monthlyRent = {};

            if (!Number.isNaN(minRentNum)) {

                filter.monthlyRent.$gte =
                    minRentNum;

            }

            if (!Number.isNaN(maxRentNum)) {

                filter.monthlyRent.$lte =
                    maxRentNum;

            }

        }

        // --------------------------------------------------------
        // OPTIONAL DATE RANGE
        // Properties stay visible; each one is flagged with whether
        // it is free for the requested dates.
        // --------------------------------------------------------

        let rangeStart = null;
        let rangeEnd = null;

        if (req.query.startDate || req.query.endDate) {

            rangeStart = parseDateOnly(req.query.startDate);
            rangeEnd = parseDateOnly(req.query.endDate);

            if (!rangeStart || !rangeEnd || rangeEnd <= rangeStart) {

                return res.status(400).json({
                    message: 'Provide a valid startDate and endDate (YYYY-MM-DD) with the end after the start'
                });

            }

            if (rangeStart < todayUtc()) {

                return res.status(400).json({
                    message: 'Start date cannot be in the past'
                });

            }

        }


        const properties =
            await Property.find(filter)

                .sort({
                    createdAt: -1
                })

                .populate(
                    'landlord',
                    'name phone'
                )

                .populate(
                    'draftAgreement'
                );


        let results = properties;

        if (rangeStart && rangeEnd && properties.length > 0) {

            const booked = await Rental.find({
                property: { $in: properties.map((p) => p._id) },
                status: { $in: Rental.CONFIRMED_STATUSES },
                ...overlapFilter(rangeStart, rangeEnd)
            }).select('property');

            const bookedIds = new Set(booked.map((r) => String(r.property)));

            results = properties.map((p) => {
                const obj = p.toObject();
                obj.availableForDates = !bookedIds.has(String(p._id));
                return obj;
            });

        }

        return res.json({

            count:
                results.length,

            properties:
                results

        });


    } catch (err) {

        console.error(
            'Get available properties error:',
            err
        );

        return res.status(500).json({
            message: 'Server error'
        });
    }
};


// ============================================================
// GET PROPERTY BY ID
// GET /api/properties/:id
// ============================================================

const getPropertyById = async (req, res) => {

    try {

        const property =
            await Property.findById(
                req.params.id
            )

                .populate(
                    'landlord',
                    'name email phone'
                )

                .populate(
                    'draftAgreement'
                );


        if (!property) {

            return res.status(404).json({
                message: 'Property not found'
            });

        }

        // Unpublished (inactive) listings are visible only to their owner and admins.
        const isOwner =
            String(property.landlord && property.landlord._id) === req.user.id;

        if (
            property.status === 'inactive' &&
            !isOwner &&
            req.user.role !== 'admin'
        ) {

            return res.status(404).json({
                message: 'Property not found'
            });

        }


        return res.json(property);


    } catch (err) {

        console.error(
            'Get property by ID error:',
            err
        );

        return res.status(500).json({
            message: 'Server error'
        });
    }
};


// ============================================================
// UPDATE PROPERTY
// PUT /api/properties/:id
// ============================================================

const updateProperty = async (req, res) => {

    try {

        const property =
            await Property.findById(
                req.params.id
            );


        if (!property) {

            return res.status(404).json({
                message: 'Property not found'
            });

        }


        // --------------------------------------------------------
        // OWNERSHIP CHECK
        // --------------------------------------------------------

        if (
            property.landlord.toString() !==
            req.user.id
        ) {

            return res.status(403).json({
                message:
                    'You can only update your own property'
            });

        }


        // --------------------------------------------------------
        // ALLOWED FIELDS
        // --------------------------------------------------------

        const allowedFields = [

            'title',
            'description',
            'propertyType',
            'address',
            'city',
            'state',
            'pincode',
            'bedrooms',
            'bathrooms',
            'area',
            'furnishing',
            'monthlyRent',
            'securityDeposit',
            'amenities',
            'availableFrom',
            'landmark',
            'customPropertyType',
            'conditions',
            'minDuration',
            'maxDuration'

        ];


        const changedFields = [];


        // --------------------------------------------------------
        // UPDATE BASIC FIELDS
        // --------------------------------------------------------

        allowedFields.forEach(field => {

            if (req.body[field] !== undefined) {

                if (field === 'amenities') {

                    property[field] =
                        Array.isArray(req.body[field])
                            ? req.body[field]
                            : (
                                req.body[field]
                                    ? [req.body[field]]
                                    : []
                            );

                } else if (
                    field === 'availableFrom' &&
                    !req.body[field]
                ) {

                    property[field] = null;

                } else {

                    property[field] =
                        req.body[field];

                }


                changedFields.push(field);

            }

        });


        // --------------------------------------------------------
        // UPDATE IMAGES
        // --------------------------------------------------------

        let updatedImages =
            property.images || [];


        // Existing images sent by frontend
        if (req.body.images !== undefined) {

            if (
                Array.isArray(
                    req.body.images
                )
            ) {

                updatedImages =
                    req.body.images;

            } else if (
                typeof req.body.images === 'string'
            ) {

                try {

                    const parsedImages =
                        JSON.parse(
                            req.body.images
                        );

                    if (
                        Array.isArray(parsedImages)
                    ) {

                        updatedImages =
                            parsedImages;

                    } else {

                        updatedImages = [
                            req.body.images
                        ];

                    }

                } catch {

                    updatedImages = [
                        req.body.images
                    ];

                }

            }

        }


        // New uploaded images
        if (
            req.files &&
            req.files.images
        ) {

            const newImages =
                req.files.images.map(
                    file =>
                        `/uploads/properties/${file.filename}`
                );


            updatedImages = [
                ...updatedImages,
                ...newImages
            ];

        }


        if (
            req.body.images !== undefined ||
            (
                req.files &&
                req.files.images &&
                req.files.images.length > 0
            )
        ) {

            property.images =
                updatedImages;

            changedFields.push('images');

        }


        // --------------------------------------------------------
        // SAVE PROPERTY
        // --------------------------------------------------------

        await property.save();


        // --------------------------------------------------------
        // ACTIVITY LOG
        // --------------------------------------------------------

        await createActivityLog({

            userId: req.user.id,

            action: 'PROPERTY_UPDATED',

            module: 'PROPERTY',

            description:
                `Property "${property.title}" was updated`,

            targetType: 'Property',

            targetId: property._id,

            metadata: {
                changedFields
            },

            req,

            status: 'success'

        });


        return res.json({

            message:
                'Property updated successfully',

            property

        });


    } catch (err) {

        console.error(
            'Update property error:',
            err
        );

        return res.status(500).json({
            message: 'Server error'
        });
    }
};


// ============================================================
// DELETE / DEACTIVATE PROPERTY
// DELETE /api/properties/:id
// ============================================================

const deleteProperty = async (req, res) => {

    try {

        const property =
            await Property.findById(
                req.params.id
            );


        if (!property) {

            return res.status(404).json({
                message: 'Property not found'
            });

        }


        // --------------------------------------------------------
        // OWNERSHIP CHECK
        // --------------------------------------------------------

        if (
            property.landlord.toString() !==
            req.user.id
        ) {

            return res.status(403).json({

                message:
                    'You can only remove your own property'

            });

        }


        // --------------------------------------------------------
        // RENTED PROPERTY CHECK
        // --------------------------------------------------------

        if (
            property.status === 'rented'
        ) {

            return res.status(400).json({

                message:
                    'A rented property cannot be removed'

            });

        }


        property.status =
            'inactive';


        await property.save();


        // --------------------------------------------------------
        // ACTIVITY LOG
        // --------------------------------------------------------

        await createActivityLog({

            userId: req.user.id,

            action:
                'PROPERTY_DEACTIVATED',

            module:
                'PROPERTY',

            description:
                `Property "${property.title}" was deactivated`,

            targetType:
                'Property',

            targetId:
                property._id,

            metadata: {

                previousStatus:
                    'available',

                newStatus:
                    'inactive'

            },

            req,

            status:
                'success'

        });


        return res.json({

            message:
                'Property deactivated successfully',

            property

        });


    } catch (err) {

        console.error(
            'Delete property error:',
            err
        );

        return res.status(500).json({
            message: 'Server error'
        });
    }
};


// ============================================================
// UPDATE PROPERTY STATUS
// PATCH /api/properties/:id/status
// ============================================================

const updatePropertyStatus = async (req, res) => {

    try {

        const property =
            await Property.findById(
                req.params.id
            );


        if (!property) {

            return res.status(404).json({

                message:
                    'Property not found'

            });

        }


        // --------------------------------------------------------
        // OWNERSHIP CHECK
        // --------------------------------------------------------

        if (
            property.landlord.toString() !==
            req.user.id
        ) {

            return res.status(403).json({

                message:
                    'Unauthorized'

            });

        }


        // --------------------------------------------------------
        // RENTED PROPERTY CHECK
        // --------------------------------------------------------

        if (
            property.status === 'rented'
        ) {

            return res.status(400).json({

                message:
                    'Rented properties cannot be modified this way'

            });

        }


        const newStatus =
            req.body.status;


        // --------------------------------------------------------
        // VALID STATUS
        // --------------------------------------------------------

        const allowedStatuses = [
            'available',
            'inactive',
            'rented'
        ];


        if (
            !allowedStatuses.includes(
                newStatus
            )
        ) {

            return res.status(400).json({

                message:
                    'Invalid property status'

            });

        }


        const previousStatus =
            property.status;


        property.status =
            newStatus;


        await property.save();


        // --------------------------------------------------------
        // ACTIVITY LOG
        // --------------------------------------------------------

        await createActivityLog({

            userId: req.user.id,

            action:
                'PROPERTY_STATUS_UPDATED',

            module:
                'PROPERTY',

            description:
                `Property "${property.title}" status changed from ${previousStatus} to ${newStatus}`,

            targetType:
                'Property',

            targetId:
                property._id,

            metadata: {

                previousStatus,

                newStatus

            },

            req,

            status:
                'success'

        });


        return res.json({

            message:
                'Property status updated successfully',

            property

        });


    } catch (err) {

        console.error(
            'Update property status error:',
            err
        );

        return res.status(500).json({

            message:
                'Server error'

        });

    }

};


// ============================================================
// TENANT — SAVED PROPERTIES (WISHLIST) & COMPARE
// ============================================================

const getSavedProperties = async (req, res) => {
    try {
        const user = await User.findById(req.user.id)
            .select('savedProperties')
            .populate({
                path: 'savedProperties',
                match: { status: { $in: ['available', 'rented'] } },
                populate: { path: 'landlord', select: 'name phone' }
            })
            .lean();

        const properties = (user?.savedProperties || []).filter(Boolean);
        const savedIds = properties.map((p) => String(p._id));

        return res.json({
            savedIds,
            properties
        });
    } catch (err) {
        console.error('Get saved properties error:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

const toggleSavedProperty = async (req, res) => {
    try {
        const { propertyId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(propertyId)) {
            return res.status(400).json({ message: 'Invalid property ID' });
        }

        const user = await User.findById(req.user.id).select('savedProperties');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const alreadySaved = (user.savedProperties || []).some(
            (id) => String(id) === String(propertyId)
        );

        if (alreadySaved) {
            user.savedProperties = user.savedProperties.filter(
                (id) => String(id) !== String(propertyId)
            );
            await user.save();
            return res.json({
                saved: false,
                savedIds: user.savedProperties.map(String),
                message: 'Removed from saved properties'
            });
        }

        const property = await Property.findById(propertyId).select('_id status');
        if (!property || !['available', 'rented'].includes(property.status)) {
            return res.status(404).json({ message: 'Property not found or unavailable' });
        }

        user.savedProperties = [...(user.savedProperties || []), property._id];
        await user.save();

        return res.json({
            saved: true,
            savedIds: user.savedProperties.map(String),
            message: 'Saved to your wishlist'
        });
    } catch (err) {
        console.error('Toggle saved property error:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

const compareProperties = async (req, res) => {
    try {
        const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
        const ids = Array.from(
            new Set(
                rawIds
                    .split(',')
                    .map((id) => id.trim())
                    .filter((id) => mongoose.Types.ObjectId.isValid(id))
            )
        ).slice(0, 3);

        if (ids.length === 0) {
            return res.json({ properties: [] });
        }

        const docs = await Property.find({
            _id: { $in: ids },
            status: { $in: ['available', 'rented'] }
        })
            .populate('landlord', 'name phone')
            .lean();

        const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
        const properties = ids.map((id) => byId.get(id)).filter(Boolean);

        return res.json({ properties });
    } catch (err) {
        console.error('Compare properties error:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// EXPORTS
// ============================================================

module.exports = {

    createProperty,

    getMyProperties,

    getAvailableProperties,

    getSavedProperties,

    toggleSavedProperty,

    compareProperties,

    getPropertyById,

    updateProperty,

    deleteProperty,

    updatePropertyStatus

};