const Agreement = require('../models/Agreement');
const AgreementAnalysis = require('../models/AgreementAnalysis');
const AIUsage = require('../models/AIUsage');

const {
    generateAgreementSummary,
    explainClause,
    detectAgreementRisks,
    answerAgreementQuestion,
    analyzePropertyConditions
} = require('../services/aiService');

const { extractDocumentText } = require('../services/documentService');

const {
    detectDocumentType,
    removeFile
} = require('../utils/fileSignature');

const {
    createActivityLog
} = require('../services/activityLogService');

const {
    createNotification
} = require('../services/notificationService');


// =====================================================
// RECORD AI USAGE
// =====================================================

const recordAIUsage = async ({
    user,
    agreement,
    operation,
    status,
    errorMessage = ''
}) => {
    try {
        await AIUsage.create({
            user,
            agreement,
            operation,
            model:
                process.env.GEMINI_MODEL || 'gemini-3.7-flash',
            status,
            errorMessage
        });
    } catch (err) {
        console.error(
            'AI usage logging error:',
            err.message
        );
    }
};


// =====================================================
// CHECK AGREEMENT AUTHORIZATION
// =====================================================

const getAuthorizedAgreement = async (
    req,
    res
) => {
    if (!req.user || !req.user.id) {
        res.status(401).json({
            message:
                'Authentication required'
        });

        return null;
    }

    const agreement =
        await Agreement.findById(
            req.params.id
        );

    if (!agreement) {
        res.status(404).json({
            message:
                'Agreement not found'
        });

        return null;
    }

    const isAdmin =
        req.user.role === 'admin';

    const isLandlord =
        agreement.landlord?.toString() ===
        req.user.id;

    const isTenant =
        agreement.tenant?.toString() ===
        req.user.id;

    if (
        !isAdmin &&
        !isLandlord &&
        !isTenant
    ) {
        res.status(403).json({
            message:
                'You are not authorized to use AI on this agreement'
        });

        return null;
    }

    if (
        !agreement.extractedText ||
        !agreement.extractedText.trim()
    ) {
        res.status(400).json({
            message:
                'No extracted agreement text is available for AI analysis'
        });

        return null;
    }

    return agreement;
};


// =====================================================
// AI SUMMARY
// =====================================================

const summarizeAgreement = async (
    req,
    res
) => {
    let agreement = null;

    try {
        agreement =
            await getAuthorizedAgreement(
                req,
                res
            );

        if (!agreement) {
            return;
        }

        const summary =
            await generateAgreementSummary(
                agreement.extractedText
            );

        const analysis =
            await AgreementAnalysis.create({
                agreement: agreement._id,
                user: req.user.id,
                type: 'summary',
                input: '',
                result: summary
            });

        await recordAIUsage({
            user: req.user.id,
            agreement: agreement._id,
            operation: 'summary',
            status: 'success'
        });

        await createActivityLog({
            userId: req.user.id,
            action: 'AI_SUMMARY',
            module: 'ai',
            description:
                'AI agreement summary generated',
            targetType: 'Agreement',
            targetId: agreement._id,
            metadata: {
                analysisId: analysis._id,
                operation: 'summary',
                model:
                    process.env.GEMINI_MODEL || ''
            },
            req,
            status: 'success'
        });

        await createNotification({
            user: req.user.id,
            title: 'AI Summary Ready',
            message: `Your AI summary for "${agreement.title || agreement.originalFileName || 'Rental Agreement'}" is ready.`,
            type: 'ai_analysis',
            link: req.user.role === 'landlord'
                ? `/landlord/analysis/${agreement._id}`
                : `/analysis/${agreement._id}`,
            relatedEntityModel: 'Agreement',
            relatedEntityId: agreement._id
        });

        return res.json({
            message:
                'Agreement summary generated successfully',
            agreementId: agreement._id,
            analysisId: analysis._id,
            summary
        });

    } catch (err) {
        console.error(
            'AI agreement summary error:',
            err.message
        );

        if (agreement) {
            await recordAIUsage({
                user: req.user.id,
                agreement: agreement._id,
                operation: 'summary',
                status: 'failed',
                errorMessage: err.message
            });

            await createActivityLog({
                userId: req.user.id,
                action: 'AI_SUMMARY',
                module: 'ai',
                description:
                    'AI agreement summary generation failed',
                targetType: 'Agreement',
                targetId: agreement._id,
                metadata: {
                    operation: 'summary',
                    error: err.message
                },
                req,
                status: 'failed'
            });
        }

        return res.status(500).json({
            message:
                'Failed to generate agreement summary',
            error: err.message
        });
    }
};


// =====================================================
// EXPLAIN CLAUSE
// =====================================================

const explainAgreementClause = async (
    req,
    res
) => {
    let agreement = null;

    try {
        agreement =
            await getAuthorizedAgreement(
                req,
                res
            );

        if (!agreement) {
            return;
        }

        const { clause } =
            req.body;

        if (
            !clause ||
            !clause.trim()
        ) {
            return res.status(400).json({
                message:
                    'clause is required'
            });
        }

        const explanation =
            await explainClause(
                agreement.extractedText,
                clause
            );

        const analysis =
            await AgreementAnalysis.create({
                agreement: agreement._id,
                user: req.user.id,
                type:
                    'clause_explanation',
                input: clause.trim(),
                result: explanation
            });

        await recordAIUsage({
            user: req.user.id,
            agreement: agreement._id,
            operation:
                'clause_explanation',
            status: 'success'
        });

        await createActivityLog({
            userId: req.user.id,
            action:
                'AI_CLAUSE_EXPLANATION',
            module: 'ai',
            description:
                'AI agreement clause explanation generated',
            targetType: 'Agreement',
            targetId: agreement._id,
            metadata: {
                analysisId: analysis._id,
                operation:
                    'clause_explanation',
                clause:
                    clause.trim(),
                model:
                    process.env.GEMINI_MODEL || ''
            },
            req,
            status: 'success'
        });

        return res.json({
            message:
                'Clause explanation generated successfully',
            agreementId:
                agreement._id,
            analysisId:
                analysis._id,
            clause:
                clause.trim(),
            explanation
        });

    } catch (err) {
        console.error(
            'AI clause explanation error:',
            err.message
        );

        if (agreement) {
            await recordAIUsage({
                user: req.user.id,
                agreement: agreement._id,
                operation:
                    'clause_explanation',
                status: 'failed',
                errorMessage:
                    err.message
            });

            await createActivityLog({
                userId: req.user.id,
                action:
                    'AI_CLAUSE_EXPLANATION',
                module: 'ai',
                description:
                    'AI clause explanation failed',
                targetType: 'Agreement',
                targetId: agreement._id,
                metadata: {
                    operation:
                        'clause_explanation',
                    error:
                        err.message
                },
                req,
                status: 'failed'
            });
        }

        return res.status(500).json({
            message:
                'Failed to explain clause',
            error: err.message
        });
    }
};


// =====================================================
// DETECT AGREEMENT RISKS
// =====================================================

const analyzeAgreementRisks = async (
    req,
    res
) => {
    let agreement = null;

    try {
        agreement =
            await getAuthorizedAgreement(
                req,
                res
            );

        if (!agreement) {
            return;
        }

        const risks =
            await detectAgreementRisks(
                agreement.extractedText
            );

        const analysis =
            await AgreementAnalysis.create({
                agreement: agreement._id,
                user: req.user.id,
                type: 'risk',
                input: '',
                result: risks
            });

        await recordAIUsage({
            user: req.user.id,
            agreement: agreement._id,
            operation:
                'risk_detection',
            status: 'success'
        });

        await createActivityLog({
            userId: req.user.id,
            action:
                'AI_RISK_DETECTION',
            module: 'ai',
            description:
                'AI agreement risk analysis completed',
            targetType: 'Agreement',
            targetId: agreement._id,
            metadata: {
                analysisId:
                    analysis._id,
                operation:
                    'risk_detection',
                model:
                    process.env.GEMINI_MODEL || ''
            },
            req,
            status: 'success'
        });

        await createNotification({
            user: req.user.id,
            title: 'AI Risk Analysis Ready',
            message: `Risk analysis for "${agreement.title || agreement.originalFileName || 'Rental Agreement'}" is complete.`,
            type: 'ai_analysis',
            link: req.user.role === 'landlord'
                ? `/landlord/analysis/${agreement._id}`
                : `/analysis/${agreement._id}`,
            relatedEntityModel: 'Agreement',
            relatedEntityId: agreement._id
        });

        return res.json({
            message:
                'Agreement risk analysis completed successfully',
            agreementId:
                agreement._id,
            analysisId:
                analysis._id,
            risks
        });

    } catch (err) {
        console.error(
            'AI risk detection error:',
            err.message
        );

        if (agreement) {
            await recordAIUsage({
                user: req.user.id,
                agreement: agreement._id,
                operation:
                    'risk_detection',
                status: 'failed',
                errorMessage:
                    err.message
            });

            await createActivityLog({
                userId: req.user.id,
                action:
                    'AI_RISK_DETECTION',
                module: 'ai',
                description:
                    'AI agreement risk analysis failed',
                targetType: 'Agreement',
                targetId: agreement._id,
                metadata: {
                    operation:
                        'risk_detection',
                    error:
                        err.message
                },
                req,
                status: 'failed'
            });
        }

        return res.status(500).json({
            message:
                'Failed to analyze agreement risks',
            error: err.message
        });
    }
};


// =====================================================
// ASK QUESTION
// =====================================================

const askAgreementQuestion = async (
    req,
    res
) => {
    let agreement = null;

    try {
        agreement =
            await getAuthorizedAgreement(
                req,
                res
            );

        if (!agreement) {
            return;
        }

        const { question, history } = req.body;

        if (
            !question ||
            !question.trim()
        ) {
            return res.status(400).json({
                message:
                    'question is required'
            });
        }

        const answer =
            await answerAgreementQuestion(
                agreement.extractedText,
                question,
                history || []
            );

        const analysis =
            await AgreementAnalysis.create({
                agreement: agreement._id,
                user: req.user.id,
                type: 'question',
                input: question.trim(),
                result: answer
            });

        await recordAIUsage({
            user: req.user.id,
            agreement: agreement._id,
            operation: 'question',
            status: 'success'
        });

        await createActivityLog({
            userId: req.user.id,
            action:
                'AI_QUESTION',
            module: 'ai',
            description:
                'AI answered a question about an agreement',
            targetType: 'Agreement',
            targetId: agreement._id,
            metadata: {
                analysisId:
                    analysis._id,
                operation:
                    'question',
                question:
                    question.trim(),
                model:
                    process.env.GEMINI_MODEL || ''
            },
            req,
            status: 'success'
        });

        return res.json({
            message:
                'Agreement question answered successfully',
            agreementId:
                agreement._id,
            analysisId:
                analysis._id,
            question:
                question.trim(),
            answer
        });

    } catch (err) {
        console.error(
            'AI agreement question error:',
            err.message
        );

        if (agreement) {
            await recordAIUsage({
                user: req.user.id,
                agreement: agreement._id,
                operation:
                    'question',
                status: 'failed',
                errorMessage:
                    err.message
            });

            await createActivityLog({
                userId: req.user.id,
                action:
                    'AI_QUESTION',
                module: 'ai',
                description:
                    'AI agreement question failed',
                targetType: 'Agreement',
                targetId: agreement._id,
                metadata: {
                    operation:
                        'question',
                    error:
                        err.message
                },
                req,
                status: 'failed'
            });
        }

        return res.status(500).json({
            message:
                'Failed to answer agreement question',
            error: err.message
        });
    }
};


// =====================================================
// GET COMPLETE AI ANALYSIS HISTORY
// =====================================================

const getAgreementAnalysisHistory =
    async (req, res) => {
        try {
            const agreement =
                await getAuthorizedAgreement(
                    req,
                    res
                );

            if (!agreement) {
                return;
            }

            const analyses =
                await AgreementAnalysis.find({
                    agreement:
                        agreement._id
                })
                    .populate(
                        'user',
                        'name email role'
                    )
                    .sort({
                        createdAt: -1
                    });

            return res.json({
                agreementId:
                    agreement._id,
                count:
                    analyses.length,
                analyses
            });

        } catch (err) {
            console.error(
                'Get AI analysis history error:',
                err.message
            );

            return res.status(500).json({
                message:
                    'Failed to get AI analysis history'
            });
        }
    };


// =====================================================
// GET LATEST SUMMARY
// =====================================================

const getLatestSummary = async (
    req,
    res
) => {
    try {
        const agreement =
            await getAuthorizedAgreement(
                req,
                res
            );

        if (!agreement) {
            return;
        }

        const analysis =
            await AgreementAnalysis.findOne({
                agreement:
                    agreement._id,
                type: 'summary'
            })
                .populate(
                    'user',
                    'name email role'
                )
                .sort({
                    createdAt: -1
                });

        if (!analysis) {
            return res.status(404).json({
                message:
                    'No summary has been generated for this agreement yet'
            });
        }

        return res.json({
            agreementId:
                agreement._id,
            analysisId:
                analysis._id,
            type:
                analysis.type,
            summary:
                analysis.result,
            generatedBy:
                analysis.user,
            createdAt:
                analysis.createdAt
        });

    } catch (err) {
        console.error(
            'Get latest summary error:',
            err.message
        );

        return res.status(500).json({
            message:
                'Failed to get latest agreement summary'
        });
    }
};


// =====================================================
// GET LATEST RISK ANALYSIS
// =====================================================

const getLatestRisks = async (
    req,
    res
) => {
    try {
        const agreement =
            await getAuthorizedAgreement(
                req,
                res
            );

        if (!agreement) {
            return;
        }

        const analysis =
            await AgreementAnalysis.findOne({
                agreement:
                    agreement._id,
                type: 'risk'
            })
                .populate(
                    'user',
                    'name email role'
                )
                .sort({
                    createdAt: -1
                });

        if (!analysis) {
            return res.status(404).json({
                message:
                    'No risk analysis has been generated for this agreement yet'
            });
        }

        return res.json({
            agreementId:
                agreement._id,
            analysisId:
                analysis._id,
            type:
                analysis.type,
            risks:
                analysis.result,
            generatedBy:
                analysis.user,
            createdAt:
                analysis.createdAt
        });

    } catch (err) {
        console.error(
            'Get latest risks error:',
            err.message
        );

        return res.status(500).json({
            message:
                'Failed to get latest agreement risks'
        });
    }
};

// =====================================================
// PROPERTY CONDITIONS ANALYSIS
// =====================================================

const analyzeConditions = async (req, res) => {
    try {
        const { conditions } = req.body || {};

        // Validate the incoming request
        if (
            typeof conditions !== 'string' ||
            !conditions.trim()
        ) {
            return res.status(400).json({
                message: 'Conditions text is required'
            });
        }

        if (conditions.length > MAX_CONDITIONS_CHARS) {
            return res.status(400).json({
                message: `Conditions are limited to ${MAX_CONDITIONS_CHARS} characters`
            });
        }

        // Generate AI analysis
        const analysis = await analyzePropertyConditions(
            conditions.trim()
        );

        if (
            typeof analysis !== 'string' ||
            !analysis.trim()
        ) {
            throw new Error(
                'AI service returned an empty analysis'
            );
        }

        await recordAIUsage({
            user: req.user.id,
            operation: 'conditions_analysis',
            status: 'success'
        });

        return res.status(200).json({
            analysis: analysis.trim()
        });

    } catch (err) {
        await recordAIUsage({
            user: req.user.id,
            operation: 'conditions_analysis',
            status: 'failed',
            errorMessage: err.message
        });

        // Log the actual error for debugging
        console.error('Analyze conditions failed:', {
            message: err.message,
            status: err.status,
            code: err.code,
            stack: err.stack
        });

        // Keep detailed errors out of production responses
        return res.status(500).json({
            message: 'Failed to analyze conditions',
            ...(process.env.NODE_ENV !== 'production' && {
                error: err.message
            })
        });
    }
};

// =====================================================
// AI CHAT UPLOAD
// =====================================================
const path = require('path');

// Limits keep a single request from sending an unbounded prompt to the model.
const MAX_DOCUMENT_CHARS = 100000;
const MAX_QUESTION_CHARS = 2000;
const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_MESSAGE_CHARS = 4000;
const MAX_CONDITIONS_CHARS = 5000;

const uploadChatDocument = async (req, res) => {
    // The file is only needed for text extraction; never keep it afterwards.
    const filePath = req.file && req.file.path;

    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const extension = detectDocumentType(filePath);

        if (!extension) {
            return res.status(400).json({
                message: 'The uploaded file is not a valid PDF, DOC or DOCX document'
            });
        }

        if (extension === 'doc') {
            return res.status(400).json({
                message: 'Text extraction is not supported for legacy .doc files. Please upload a PDF or DOCX.'
            });
        }

        let extractedText = await extractDocumentText(filePath, extension);

        if (typeof extractedText !== 'string' || !extractedText.trim()) {
            return res.status(422).json({
                message: 'No readable text was found in this document (it may be a scanned image).'
            });
        }

        const truncated = extractedText.length > MAX_DOCUMENT_CHARS;

        if (truncated) {
            extractedText = extractedText.slice(0, MAX_DOCUMENT_CHARS);
        }

        return res.json({
            message: truncated
                ? 'Document processed. It was long, so only the first part is used for questions.'
                : 'Document processed successfully',
            extractedText,
            truncated
        });
    } catch (err) {
        console.error('Upload chat document error:', err.message);
        return res.status(500).json({ message: 'Failed to process document' });
    } finally {
        if (filePath) {
            removeFile(filePath);
        }
    }
};

// =====================================================
// AI CHAT
// =====================================================
const chatWithDocument = async (req, res) => {
    try {
        const { documentText, question, history } = req.body || {};

        if (
            typeof documentText !== 'string' || !documentText.trim() ||
            typeof question !== 'string' || !question.trim()
        ) {
            return res.status(400).json({ message: 'Document text and question are required' });
        }

        if (documentText.length > MAX_DOCUMENT_CHARS) {
            return res.status(413).json({ message: 'The document is too long to analyse' });
        }

        if (question.length > MAX_QUESTION_CHARS) {
            return res.status(400).json({
                message: `Questions are limited to ${MAX_QUESTION_CHARS} characters`
            });
        }

        // Keep only well-formed recent messages; roles are restricted to user/assistant.
        const safeHistory = Array.isArray(history)
            ? history
                .filter((m) =>
                    m &&
                    (m.role === 'user' || m.role === 'assistant' || m.role === 'ai') &&
                    typeof m.content === 'string'
                )
                .slice(-MAX_HISTORY_MESSAGES)
                .map((m) => ({
                    role: m.role === 'user' ? 'user' : 'assistant',
                    content: m.content.slice(0, MAX_HISTORY_MESSAGE_CHARS)
                }))
            : [];

        const answer = await answerAgreementQuestion(documentText, question.trim(), safeHistory);

        await recordAIUsage({
            user: req.user.id,
            operation: 'document_chat',
            status: 'success'
        });

        return res.json({ answer });
    } catch (err) {
        await recordAIUsage({
            user: req.user.id,
            operation: 'document_chat',
            status: 'failed',
            errorMessage: err.message
        });

        console.error('Chat error:', err.message);
        return res.status(500).json({ message: 'Failed to answer question' });
    }
};

module.exports = {
    summarizeAgreement,
    explainAgreementClause,
    analyzeAgreementRisks,
    askAgreementQuestion,
    getAgreementAnalysisHistory,
    getLatestSummary,
    getLatestRisks,
    analyzeConditions,
    uploadChatDocument,
    chatWithDocument
};