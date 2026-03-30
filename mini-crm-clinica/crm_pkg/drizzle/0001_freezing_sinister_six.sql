CREATE TABLE `atendimentos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`pacienteId` int NOT NULL,
	`descricao` text NOT NULL,
	`status` enum('AGUARDANDO','EM_ATENDIMENTO','FINALIZADO') NOT NULL DEFAULT 'AGUARDANDO',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `atendimentos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pacientes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nome` varchar(255) NOT NULL,
	`telefone` varchar(20) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pacientes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `atendimentos` ADD CONSTRAINT `atendimentos_pacienteId_pacientes_id_fk` FOREIGN KEY (`pacienteId`) REFERENCES `pacientes`(`id`) ON DELETE cascade ON UPDATE no action;